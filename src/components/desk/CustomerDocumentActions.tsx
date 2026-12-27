import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { prepareCustomerDocument, finishCustomerDocument, downloadCustomerDocument } from "@/lib/desk/customer-documents.functions";
import { DOCUMENT_KINDS, DOCUMENT_LABELS, documentFilename, type DocumentKind } from "@/lib/desk/customer-documents";
import { useBackLayer } from "@/lib/desk/use-back-layer";
import { PdfView } from "@/components/desk/PdfView";
import { assistantRequestLink, assistantRequestNotice } from "@/lib/desk/assistant-presentation";
import { SystemEditor } from "@/components/desk/SystemEditor";
import { type ReportLine } from "@/lib/desk/report-spec";
import { PrintAccess } from "@/lib/desk/print-access";
import { CustomerQuestionVoice } from "@/components/desk/CustomerQuestionVoice";
export function CustomerDocumentActions({ pw,hasSpec,ensureQuote,name,daily,loads,lines = [],availableLines = [],onEditSystem }: {
  lines?:ReportLine[];availableLines?:ReportLine[];onEditSystem?:((lines:ReportLine[])=>void)|undefined;
  pw:string;hasSpec:boolean;ensureQuote?:((name:string)=>Promise<string>)|undefined;name:string;daily:number|null;loads:number[]|null;
}) {
  const prepare=useServerFn(prepareCustomerDocument),finish=useServerFn(finishCustomerDocument),download=useServerFn(downloadCustomerDocument);
  const [open,setOpen]=useState<DocumentKind|null>(null);
  const [customerName,setCustomerName]=useState(name === "Customer" ? "" : name);
  const [editor,setEditor]=useState<"items"|"strings"|null>(null);
  const [preview,setPreview]=useState<{kind:DocumentKind;url:string;blob:Blob}|null>(null);
  const selected=useRef(open);selected.current=open;
  const jobs=useRef(new Map<string,Promise<Awaited<ReturnType<typeof buildDocument>>>>());
  const quoteJobs=useRef(new Map<string,Promise<string>>());
  const signature=JSON.stringify([lines,customerName,daily,loads]);
  useEffect(()=>{jobs.current.clear();quoteJobs.current.clear();setPreview(null);},[signature]);
  useEffect(()=>()=>{jobs.current.clear();quoteJobs.current.clear();},[]);
  useEffect(()=>{if(!preview) return;return()=>URL.revokeObjectURL(preview.url);},[preview]);
  const canEdit=Boolean(onEditSystem && lines.length);
  async function buildDocument(kind:DocumentKind) {
    if (!ensureQuote) throw new Error("احفظ عرض السعر أولاً");
    let quoteJob=quoteJobs.current.get(signature);
    if(!quoteJob) {
      quoteJob=ensureQuote(customerName.trim() || "عميل ACTES");
      quoteJobs.current.set(signature,quoteJob);
      void quoteJob.catch(()=>{if(quoteJobs.current.get(signature)===quoteJob) quoteJobs.current.delete(signature);});
    }
    const quoteId=await quoteJob;
    const result=await prepare({data:{pw,quoteId,kind,daily,loads}});
    let blob:Blob|undefined;
    if (!result.ready) {
      let bytes:Uint8Array;
      if (result.layout==="flow") {
        const {vectorFlowPdf}=await import("@/lib/desk/dom-pdf");
        bytes=await vectorFlowPdf(result.html,{width:760,root:".qt",breakAt:".qt tr",mx:10,my:8});
      } else {
        const {htmlPagesToPdf}=await import("@/lib/desk/html-pdf");
        bytes=await htmlPagesToPdf(result.html);
      }
      blob=new Blob([bytes as BlobPart],{type:"application/pdf"});
      if (kind==="quote" && selected.current===kind) setPreview({kind,url:URL.createObjectURL(blob),blob});
      const uploaded=await supabase.storage.from("customer-documents").uploadToSignedUrl(result.path,result.uploadToken,blob,{contentType:"application/pdf"});
      if (uploaded.error) throw uploaded.error;
      await finish({data:{pw,code:result.code}});
    }
    if (!["quote","catalogs"].includes(kind)) return { ...result,url:null,whatsapp:assistantRequestLink(kind,result.quoteNo,result.code) };
    const file=await download({data:{pw,code:result.code}});
    if (!blob) {
      const response=await fetch(file.url);
      if (!response.ok) throw new Error("تعذر تنزيل الملف؛ حاول مجدداً");
      blob=await response.blob();
    }
    return { ...result,url:file.url,blob, whatsapp: ["quote","catalogs"].includes(kind) ? null : assistantRequestLink(kind,result.quoteNo,result.code) };
  }
  const getDocument=(kind:DocumentKind)=>{
    const key=signature+kind;
    const existing=jobs.current.get(key);
    if(existing) return existing;
    const job=buildDocument(kind);
    jobs.current.set(key,job);
    void job.catch(()=>{if(jobs.current.get(key)===job) jobs.current.delete(key);});
    return job;
  };
  useEffect(()=>{
    if(!ensureQuote || !lines.length || !customerName.trim()) return;
    let active=true;
    // Warm the small quote first; never compete with it by merging catalogs at the same time.
    void getDocument("quote").then(async()=>{if(active) await getDocument("catalogs");}).catch(()=>{});
    return()=>{active=false;};
  },[signature]);
  const request=useMutation({mutationFn:getDocument});
  const close=() => {if (!request.isPending) {setOpen(null);setPreview(null);request.reset();}};
  useBackLayer(open!==null || editor!==null,()=>{
    if(request.isPending) return;
    if(editor) setEditor(null); else close();
  });
  const startRequest=(kind:DocumentKind)=>{request.reset();setPreview(null);selected.current=kind;setOpen(kind);if(["quote","catalogs"].includes(kind) || customerName.trim().length>=2) request.mutate(kind);};
  return <PrintAccess.Provider value={false}>
    {DOCUMENT_KINDS.filter((kind)=>hasSpec || ["quote","catalogs"].includes(kind)).map((kind)=><button key={kind} type="button" className={`rounded-xl border px-3 py-3 text-sm font-bold ${kind==="quote" ? "border-primary bg-primary text-primary-foreground" : ""}`} onClick={()=>startRequest(kind)}>{DOCUMENT_LABELS[kind]}</button>)}
    {canEdit && <button type="button" className="rounded-xl border px-3 py-3 text-sm font-bold" onClick={()=>setEditor("items")}>تعديل المنظومة</button>}
    {canEdit && <button type="button" className="rounded-xl border px-3 py-3 text-sm font-bold" onClick={()=>setEditor("strings")}>تعديل الاسترنقات</button>}
    {editor && <SystemEditor stringsApplyLabel="اعتماد الاسترنقات" editPrices={false} registerBack={false} mode={editor} lines={lines} availableLines={availableLines} onClose={()=>setEditor(null)} onApply={(next)=>{
      request.reset();onEditSystem?.(next);setEditor(null);
    }} />}
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-2"><section role="dialog" aria-modal="true" aria-label={DOCUMENT_LABELS[open]} dir="rtl" className={`flex w-full flex-col overflow-hidden rounded-xl bg-card text-center shadow-xl ${["quote","catalogs"].includes(open) ? "h-[92vh] max-w-4xl" : "max-w-lg"}`}>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border p-3"><h2 className="text-base font-bold">{DOCUMENT_LABELS[open]}</h2><button type="button" onClick={close} disabled={request.isPending} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">إغلاق</button></div>
      {!request.isPending && !request.data && !request.error && <form className="flex flex-col gap-3" onSubmit={(e)=>{e.preventDefault();if(customerName.trim().length >= 2) request.mutate(open);}}>
        <CustomerQuestionVoice question="ما اسمك ليظهر في الملف؟" />
        <label className="text-sm">اسم العميل<input aria-label="اسم العميل" autoFocus required minLength={2} maxLength={120} value={customerName} onChange={(e)=>setCustomerName(e.target.value)} className="mt-2 h-12 w-full rounded-xl border bg-background px-3 text-center" /></label>
        <button type="submit" className="rounded-xl bg-primary px-3 py-3 text-sm font-bold text-primary-foreground">تجهيز الملف</button>
      </form>}
      {request.isPending && !preview && <p role="status">جارٍ تجهيز الملف من عرض السعر الخاص بك…</p>}
      {request.error && <p role="alert" className="text-sm text-destructive">{request.error instanceof Error?request.error.message:"تعذر تجهيز الملف؛ حاول مجدداً"}</p>}
      {(preview?.kind===open || request.data?.url) && <div className="flex min-h-0 flex-1 flex-col"><PdfView url={preview?.kind===open ? preview.url : request.data!.url!} blob={preview?.kind===open ? preview.blob : request.data && "blob" in request.data ? request.data.blob : undefined} autoRotate={open !== "sld"} filename={documentFilename(open)} pw={pw} /></div>}
      {request.data?.whatsapp && <div className="flex shrink-0 flex-col gap-2 p-3">
        <p className="text-xs leading-5">{assistantRequestNotice(open)}</p>
        <a href={request.data.whatsapp} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-primary px-3 py-3 text-sm font-bold text-primary-foreground">إشعار وتأكيد الطلب عبر واتساب</a>
      </div>}
    </section></div>}
  </PrintAccess.Provider>;
}
