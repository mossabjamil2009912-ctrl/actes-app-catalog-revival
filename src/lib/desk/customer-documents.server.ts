import { createHash, randomBytes } from "node:crypto";
import { documentSnapshotSchema, documentFilename, documentConfirmation, documentDue, documentWaitSeconds, documentGate, documentLink, type DocumentSnapshot, type DocumentKind } from "@/lib/desk/customer-documents";
import { normalizeYemeniPhone } from "@/lib/desk/study-sms";
type Db = (typeof import("@/lib/desk/db.server"))["supabaseAdmin"];
const BUCKET = "customer-documents";
const MAX = 15 * 1024 * 1024;
export async function reserveDocument(db: Db, kind: DocumentKind, snapshot: DocumentSnapshot, quoteId: string | null, recipient: string | null) {
  const source = [kind,quoteId,recipient,snapshot];
  if (kind === "sld") source.push("single-page-strings-v1");
  if (kind === "pvsyst") source.push("annual-english-only-v3");
  if (kind === "catalogs") source.push("english-small-catalogs-v1");
  const fingerprint = createHash("sha256").update(JSON.stringify(source)).digest("hex");
  const code = "DOC-" + randomBytes(10).toString("hex").toUpperCase();
  const saved = await db.from("customer_document_requests").upsert({ code, fingerprint, kind, snapshot: snapshot as never, quote_id: quoteId, recipient, storage_path: `${code}/document.pdf` }, { onConflict: "fingerprint", ignoreDuplicates: true });
  if (saved.error) throw saved.error;
  const row = await db.from("customer_document_requests").select("*").eq("fingerprint",fingerprint).single();
  if (row.error) throw row.error;
  return row.data;
}
export async function readDocument(db: Db, code: string) {
  const row = await db.from("customer_document_requests").select("*").eq("code",code).single();
  if (row.error || !row.data) throw new Error("رمز الملف غير صحيح");
  return row.data;
}
async function saveBytes(db: Db, code: string, path: string, bytes: Uint8Array, generatedAndValidated = false) {
  if (bytes.length > MAX || bytes.length < 100 || Buffer.from(bytes.subarray(0,5)).toString() !== "%PDF-") throw new Error("ملف PDF غير صالح أو يتجاوز 15 ميغابايت");
  // Validate the entire document, not just its header, before making it ready.
  if (!generatedAndValidated) {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.load(bytes);
    if (pdf.getPageCount() < 1) throw new Error("ملف PDF فارغ");
  }
  const upload = await db.storage.from(BUCKET).upload(path, bytes, { contentType: "application/pdf", upsert: true });
  if (upload.error) throw upload.error;
  const saved = await db.from("customer_document_requests").update({ ready: true, error: null }).eq("code",code).in("status",["prepared","queued"]);
  if (saved.error) throw saved.error;
}
export async function finishDocument(db: Db, code: string) {
  const row = await readDocument(db,code);
  if (!["prepared","queued"].includes(row.status)) return;
  const file = await db.storage.from(BUCKET).download(row.storage_path);
  if (file.error || !file.data) throw new Error("لم يكتمل رفع الملف");
  if (file.data.size > MAX) throw new Error("حجم الملف يتجاوز الحد المدعوم");
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.load(await file.data.arrayBuffer());
  if (!pdf.getPageCount()) throw new Error("ملف PDF فارغ");
  const r = await db.from("customer_document_requests").update({ ready: true,error:null }).eq("code",code).in("status",["prepared","queued"]);
  if (r.error) throw r.error;
}
/** Follow only bounded same-origin file redirects; never send credentials. */
export async function fetchCatalogFile(fileUrl: string, method: "GET" | "HEAD" = "GET"): Promise<Response> {
  let url = new URL(fileUrl);
  const origin = url.origin;
  const signal = AbortSignal.timeout(25000);
  for (let hop = 0; hop <= 3; hop++) {
    const response = await fetch(url.href, { method, redirect: "manual", signal });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location || hop === 3) throw new Error("تعذر الوصول إلى ملف الكتالوج");
    const next = new URL(location, url);
    if (next.origin !== origin || next.username || next.password) throw new Error("تحويل الكتالوج خارج المصدر المعتمد");
    url = next;
  }
  throw new Error("تعذر الوصول إلى ملف الكتالوج");
}
export async function catalogBytes(snapshot: DocumentSnapshot) {
  const { productDocumentLibrary } = await import("@/lib/desk/product-document-source.server");
  const { matchingProductDocuments, selectProductDocuments } = await import("@/lib/desk/product-documents");
  const library = await productDocumentLibrary(snapshot.lines);
  selectProductDocuments(snapshot.lines, library); // Enforce the eight-document bound before file lookups.
  const candidates = [...new Map(matchingProductDocuments(snapshot.lines, library)
    .flatMap(group => group.slice(0, 4)).map(doc => [doc.file_url, doc])).values()];
  // Compare only already matching English files, never choose a lighter different product.
  for (let i = 0; i < candidates.length; i += 4) {
    await Promise.all(candidates.slice(i, i + 4).map(async doc => {
      try {
        const response = await fetchCatalogFile(doc.file_url, "HEAD");
        const size = Number(response.headers.get("content-length"));
        if (response.ok && size > 0) doc.byteSize = size;
      } catch { /* Missing size metadata must not discard a matching catalog. */ }
    }));
  }
  const docs = selectProductDocuments(snapshot.lines, candidates);
  const { PDFDocument } = await import("pdf-lib");
  const out = await PDFDocument.create();
  let total = 0;
  for (let i=0;i<docs.length;i+=3) {
    const sources=await Promise.all(docs.slice(i,i+3).map(async doc=>{
    const response = await fetchCatalogFile(doc.file_url);
    if (!response.ok || !response.body) throw new Error(`تعذر جلب كتالوج ${doc.title}`);
    const reader = response.body.getReader(), chunks: Uint8Array[] = [];
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.length;
      if (total > MAX) { await reader.cancel(); throw new Error("حجم الكتالوجات يتجاوز 15 ميغابايت"); }
      chunks.push(part.value);
    }
    const source = await PDFDocument.load(new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer()));
    return source;
    }));
    for(const source of sources) {
      if (!source.getPageCount() || out.getPageCount() + source.getPageCount() > 300) throw new Error("عدد صفحات الكتالوجات يتجاوز الحد المدعوم");
      for (const page of await out.copyPages(source, source.getPageIndices())) out.addPage(page);
    }
  }
  return out.save();
}
export async function prepareDocument(db: Db, code: string, origin: string) {
  const row = await readDocument(db,code);
  const kind = row.kind as DocumentKind;
  if (row.ready) return { code, ready: true as const, filename: documentFilename(kind), link: documentLink(code) };
  if (!["prepared","queued"].includes(row.status)) throw new Error("طلب الملف غير متاح للتجهيز");
  const snapshot = documentSnapshotSchema.parse(row.snapshot);
  const rendered = kind === "catalogs" ? { bytes: await catalogBytes(snapshot) } : await (await import("@/lib/desk/customer-document-render")).renderCustomerDocument(kind,snapshot,origin);
  if (rendered.bytes) {
    await saveBytes(db,code,row.storage_path,rendered.bytes,kind === "catalogs");
    return { code, ready: true as const, filename: documentFilename(kind), link: documentLink(code) };
  }
  const slot = await db.storage.from(BUCKET).createSignedUploadUrl(row.storage_path,{ upsert: true });
  if (slot.error) throw slot.error;
  return { code, ready: false as const, html: rendered.html!, layout: rendered.layout!, path: row.storage_path, uploadToken: slot.data.token, filename: documentFilename(kind), link: documentLink(code) };
}
export async function uploadDocument(db: Db, code: string, base64: string) {
  const row = await readDocument(db,code);
  if (!["prepared","queued"].includes(row.status)) throw new Error("الطلب غير متاح للرفع");
  await saveBytes(db,code,row.storage_path,new Uint8Array(Buffer.from(base64,"base64")));
}
export async function documentBotAction(db: Db, input: { code: string; phone: string; inboundId: string; action: "receive" | "ready" | "accepted" | "failed"; providerId?: string | undefined; error?: string | undefined }, now = Date.now()) {
  const phone = normalizeYemeniPhone(input.phone);
  if (!phone) throw new Error("رقم واتساب غير صالح");
  let row = await readDocument(db,input.code);
  const kind = row.kind as DocumentKind;
  if (row.recipient && row.recipient !== phone) throw new Error("هذا الطلب مرتبط بمستلم آخر");
  if (input.action === "receive") {
    if (row.status !== "prepared") return { kind: "already", text: row.status === "failed" ? "تعذر تجهيز الطلب السابق؛ يرجى التواصل مع الفريق." : "طلب هذا الملف مسجل بالفعل؛ لن نكرر إرساله." };
    const claimed = await db.from("customer_document_requests").update({ recipient: phone, inbound_id: input.inboundId, send_after: documentDue(now,kind), status: "queued" }).eq("code",row.code).eq("status","prepared").select("*");
    if (claimed.error) throw claimed.error;
    if (!claimed.data.length) return { kind: "already",text:"طلب الملف مسجل بالفعل." };
    row = claimed.data[0]!;
    return { kind: "queued",code:row.code,text:documentConfirmation(kind),waitSeconds:documentWaitSeconds(kind),sendAfter:row.send_after };
  }
  if (row.recipient !== phone || row.inbound_id !== input.inboundId) throw new Error("طلب غير صالح");
  if (input.action === "accepted") {
    if (!input.providerId) throw new Error("لم يؤكد واتساب قبول الإرسال");
    const r = await db.from("customer_document_requests").update({ status:"accepted",provider_id:input.providerId,error:null }).eq("code",row.code).eq("status","sending");
    if (r.error) throw r.error;
    return { kind:"accepted" };
  }
  if (input.action === "failed") {
    const r = await db.from("customer_document_requests").update({ ...(row.status === "queued" ? {status:"failed"} : {}),error:(input.error ?? "تعذر إرسال الملف").slice(0,1000) }).eq("code",row.code).in("status",["queued","sending"]);
    if (r.error) throw r.error;
    return { kind:"failed",text:`تعذر تجهيز أو إرسال ${documentFilename(kind)}؛ يرجى التواصل مع الفريق.` };
  }
  const gate = documentGate(row,now);
  if (gate !== "document") return { kind:gate,waitSeconds:Math.max(15,Math.ceil((Date.parse(row.send_after ?? documentDue(now))-now)/1000)) };
  const signed = await db.storage.from(BUCKET).createSignedUrl(row.storage_path,600,{ download:documentFilename(kind) });
  if (signed.error) throw signed.error;
  const claim = await db.from("customer_document_requests").update({ status:"sending" }).eq("code",row.code).eq("status","queued").select("code");
  if (claim.error) throw claim.error;
  if (!claim.data.length) return { kind:"already" };
  return { kind:"document",document:{ link:signed.data.signedUrl,filename:documentFilename(kind),caption:`${documentFilename(kind)} — ACTES` } };
}

/** Check ownership using the encrypted quote session, never the supplied phone. */
export async function ownedQuote(pw: string, quoteId: string) {
  const { requireQuoteAccess } = await import("@/lib/desk/quote-access.server");
  const access = await requireQuoteAccess(pw,process.env["DASHBOARD_PASSWORD"],process.env["QUOTE_SESSION_SECRET"]);
  // saveQuote records server-created IDs in this encrypted session, including
  // customer-path quotes created while the same browser has active team access.
  if (access.mode === "user" && (access.session?.data.quoteIds ?? []).includes(quoteId)) return access;
  if (access.mode === "user" && access.session?.data.teamId) {
    const { supabaseAdmin: db } = await import("./db.server");
    const { data, error } = await db.from("quotes").select("id").eq("id", quoteId)
      .eq("created_by_team_id", access.session.data.teamId).or("created_via.is.null,created_via.neq.customer").maybeSingle();
    if (error || !data) throw new Error("غير مصرح بهذا العرض");
  } else if (access.mode === "user" && !(access.session?.data.quoteIds ?? []).includes(quoteId)) throw new Error("غير مصرح بهذا العرض");
  return access;
}
