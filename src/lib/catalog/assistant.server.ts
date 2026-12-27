import type { Msg } from "./messages";
import { publicLibraryClient } from "./library-specs.server";
const admin = async () => publicLibraryClient();
async function attachmentsFor(r: Awaited<ReturnType<typeof prepareAssistant>>, origin: string) {
  if (!r.send) return [];
  const { pickAttachments, pickBrandDocs } = await import("@/lib/catalog/catalog-send");
  const docs = (await import("../../../public/brand-docs/pylontech.json")).default;
  const official = pickBrandDocs(docs, r.send.text, origin);
  // Official documents of the named model come first, then our own catalogs.
  return [...official, ...pickAttachments(r.send.ids, r.send.cats, r.send.text, origin)].slice(0, 3);
}

export async function runAssistant(data: { messages: Msg[] }, origin = "") {
  const r = await prepareAssistant(data);
  const catalogs = await attachmentsFor(r, origin);
  const { streamChatCompletion } = await import("@lovable.dev/ai-gateway");
  try {
    const stream = await streamChatCompletion({ model: "google/gemini-3-flash-preview", reasoning_effort: "low", messages: r.messages });
    let answer = "";
    for await (const event of stream) answer += event.choices?.[0]?.delta?.content ?? "";
    return { answer: answer || "عذراً، لم أتمكن من الإجابة.", sources: [] as { id: string; title: string }[], catalogs };
  } catch (error) {
    console.error("catalog assistant", error);
    return { answer: "عذراً، حدث خطأ مؤقت. حاول مرة أخرى.", sources: [] as { id: string; title: string }[], catalogs };
  }
}

/** Streams the answer as plain text chunks so the first words appear immediately. */
export async function streamAssistant(data: { messages: Msg[] }, origin = "") {
  const r = await prepareAssistant(data);
  const catalogs = await attachmentsFor(r, origin);
  const { streamChatCompletion } = await import("@lovable.dev/ai-gateway");
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      try {
        const s = await streamChatCompletion({
          model: "google/gemini-3-flash-preview",
          reasoning_effort: "minimal",
          messages: r.messages,
        });
        for await (const ev of s) {
          const t = ev?.choices?.[0]?.delta?.content;
          if (t) ctrl.enqueue(enc.encode(t));
        }
      } catch (e) {
        console.error(e);
        ctrl.enqueue(enc.encode("عذراً، حدث خطأ مؤقت. حاول مرة أخرى."));
      }
      ctrl.close();
    },
  });
  return { stream, catalogs };
}

async function prepareAssistant(data: { messages: Msg[] }) {
  {
    const sb = await admin();
    const userMsgs = data.messages.filter((m) => m.role === "user");
    const dg = (s: string) =>
      s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
    const alias = (s: string) =>
      s
        .replace(/دا[يى]|ديي|ديا[يى]/g, " Deye ")
        .replace(/سول[يى][سز]/g, " Solis ")
        .replace(/بايلونتك|بيلونتك|بايلون/g, " Pylontech ")
        .replace(/سانتك|صنتك/g, " Suntech ")
        .replace(/هايث[يى]وم|ه[يى]ث[يى]وم/g, " HiTHIUM ")
        .replace(/ل[يى] ?باور/g, " Li Power ")
        .replace(/ف[يى]د[وو]س/g, " FIDUS ")
        .replace(/([A-Za-z]) +(\d)/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim();
    const last = alias(dg(userMsgs[userMsgs.length - 1]?.content ?? ""));
    const prev = alias(dg(userMsgs[userMsgs.length - 2]?.content ?? ""));

    // Split comparison questions into separate product parts so each product gets its own specs.
    const parts = last
      .split(/\s+(?:و|مع|vs\.?|versus|or|أو|او|and)\s+|،|,|\s+بين\s+|قارن|مقارنة|الفرق/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    const isCompare = parts.length > 1 || /قارن|مقارن|الفرق|افضل|أفضل|vs|compare/i.test(last);

    const sem = await import("@/lib/catalog/semantic.server");
    const { fuseRanks } = await import("@/lib/catalog/rank");
    type Hit = { catalog_id: string; title: string; page: number; content: string; score: number };
    {
      const [c, p] = await Promise.all([
        sb.from("catalogs").select("id,title,keywords"),
        sb.from("catalog_profiles").select("catalog_id,specs"),
      ]);
      const cats = c.data ?? [], profs = p.data ?? [];
    type Prof = { product_type?: string; models?: string[]; summary_en?: string; specs?: { model: string; key_specs: string }[] };
    const profOf = new Map((profs ?? []).map((p) => [p.catalog_id as string, p.specs as Prof]));
    const catLines = (cats ?? []).map((c) => {
      const p = profOf.get(c.id);
      return { id: c.id, line: `${c.title} | ${c.keywords} | ${p?.product_type ?? ""} | ${(p?.models ?? []).join(", ").slice(0, 200)}` };
    });

    // 1) Understand the question (meaning, dialect, follow-ups) + embed it, alongside keyword searches.
    const embedText = [prev, last].filter(Boolean).join("\n");
    // Fast path: a clear brand + model number (e.g. "سوليس 50", "فيدوس 16") is matched instantly
    // in memory, so the slow AI-understanding and embedding steps are skipped.
    const fastIds: string[] = [];
    for (const p of parts.length > 1 ? parts : [last]) {
      const brand = p.match(/Deye|Solis|Pylontech|Suntech|HiTHIUM|Li Power|FIDUS/i)?.[0]?.toLowerCase();
      const nums = p.match(/\d+(?:\.\d+)?/g) ?? [];
      if (!brand || !nums.length) continue;
      for (const c of catLines) {
        const hay = c.line.toLowerCase();
        if (hay.includes(brand) && nums.some((n) => new RegExp(`(^|[^\\d.])${n}(k|kw|kwh|ah|w)?\\b`, "i").test(hay)) && !fastIds.includes(c.id))
          fastIds.push(c.id);
      }
    }
    const fast = fastIds.length > 0 && fastIds.length <= 4 * Math.max(1, parts.length);
    const [u, qEmb, { data: a }, { data: b }, ...partRes] = await Promise.all([
      // Cap the understanding step so it never holds up the answer.
      fast ? Promise.resolve(null) : sem.understandQuestion(data.messages, catLines),
      fast ? Promise.resolve(null) : sem.embed([embedText]).then((v) => v[0]).catch((e) => (console.error("embed", e), null)),
      sb.rpc("search_chunks", { q: last, lim: isCompare ? 6 : 7 }),
      prev ? sb.rpc("search_chunks", { q: `${prev} ${last}`, lim: 4 }) : Promise.resolve({ data: [] }),
      ...(parts.length > 1 ? parts.slice(0, 4).map((p) => sb.rpc("search_chunks", { q: p, lim: 7 })) : []),
    ]);
    // 2) Semantic + cross-language searches.
    const vec = qEmb ? sem.toVector(qEmb) : null;
    const [semChunks, semProfs, enRes] = await Promise.all([
      vec ? sb.rpc("match_chunks", { query_embedding: vec, lim: 12 }).then((r) => (r.data ?? []) as Hit[]) : Promise.resolve([] as Hit[]),
      vec ? sb.rpc("match_profiles", { query_embedding: vec, lim: 6 }).then((r) => (r.data ?? []) as { catalog_id: string; score: number }[]) : Promise.resolve([]),
      u?.search_query_en ? sb.rpc("search_chunks", { q: u.search_query_en, lim: 6 }).then((r) => (r.data ?? []) as Hit[]) : Promise.resolve([] as Hit[]),
    ]);

    const base: Hit[] = [...semChunks, ...((a as Hit[]) ?? []), ...((b as Hit[]) ?? []), ...enRes, ...partRes.flatMap((r) => (r.data as Hit[]) ?? [])];
    // Direct model match: brand + power number (e.g. "Solis 20" -> catalog whose keywords contain "20K").
    const modelIds: string[] = [];
    for (const p of [...(parts.length > 1 ? parts : [last]), u?.search_query_en ?? ""]) {
      const brand = p.match(/Deye|Solis|Pylontech|Suntech|HiTHIUM|Li Power|FIDUS/i)?.[0]?.toLowerCase();
      const nums = p.match(/\d+(?:\.\d+)?/g) ?? [];
      for (const c of catLines) {
        const hay = c.line.toLowerCase();
        if (brand && !hay.includes(brand)) continue;
        if (nums.some((n) => new RegExp(`(^|[^\\d.])${n}(k|kw|kwh|ah|w)?\\b`, "i").test(hay)) && !modelIds.includes(c.id))
          modelIds.push(c.id);
      }
    }
    const ids = (r: { catalog_id: string }[] | null | undefined) => (r ?? []).map((x) => x.catalog_id);
    const topIds = fuseRanks(
      [u?.catalog_ids ?? [], modelIds.slice(0, 6), ids(semProfs), ids(semChunks), ids(a as Hit[]), ids(enRes)],
      60,
      [3, 1.5, 1.5, 1, 0.7, 0.7],
    ).slice(0, u?.catalog_ids.length ? Math.max(4, u.catalog_ids.length) : 5);
    const titleOf = new Map((cats ?? []).map((c) => [c.id as string, c.title as string]));
    let full: typeof base = [];
    if (topIds.length) {
      const { data: rows } = await sb
        .from("catalog_chunks")
        .select("catalog_id,page,content")
        .in("catalog_id", topIds.slice(0, 6));
      const garbled = (t: string) => (t.match(/[\uFB50-\uFEFF]/g)?.length ?? 0) > 20 || (t.match(/\u202B|\u202C/g)?.length ?? 0) > 20;
      full = (rows ?? [])
        .filter((r) => !garbled(r.content))
        .map((r) => ({ ...r, title: titleOf.get(r.catalog_id) ?? "", score: 0 }));
    }
    const seen = new Set<string>();
    const noisy = (t: string) => (t.match(/[\uFB50-\uFEFF]/g)?.length ?? 0) > 20 || (t.match(/\u202B|\u202C/g)?.length ?? 0) > 20;
    const chunks = [...full, ...base].filter((c) => {
      if (noisy(c.content)) return false;
      const k = `${c.catalog_id}-${c.page}-${c.content.slice(0, 40)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 60);

    const profileText = topIds
      .map((id) => {
        const p = profOf.get(id);
        if (!p) return "";
        return `[ملف المنتج: ${titleOf.get(id)}]\nType: ${p.product_type}\n${p.summary_en}\n${(p.specs ?? []).map((s) => `${s.model}: ${s.key_specs}`).join("\n")}`;
      })
      .filter(Boolean)
      .join("\n\n");
    const context = [profileText, chunks.map((c) => `[كتالوج: ${c.title} | id: ${c.catalog_id} | صفحة ${c.page}]\n${c.content}`).join("\n\n---\n\n")]
      .filter(Boolean)
      .join("\n\n===\n\n");
    const list = catLines.map((c) => `- ${c.line}`).join("\n");
    const lang = u?.answer_language ?? (/[\u0600-\u06FF]/.test(last) ? "ar" : "en");

    const system = `أنت خبير منتجات لشركة طاقة شمسية، تعرف كل كتالوجات منتجاتها. ${lang === "en" ? "Answer in ENGLISH (the user wrote in English)." : "أجب بالعربية."} إجابة مباشرة ومرتبة بدون مقدمات.
- نسّق الإجابة بصيغة Markdown: للسؤال البسيط القيمة فقط مع **إبراز الأرقام والموديل بالخط العريض**. عند طلب المواصفات الكاملة استخدم جدولاً (| البند | القيمة |). للمقارنات استخدم جدولاً عموده الأول البند وبقية الأعمدة المنتجات، ثم سطر "**الخلاصة:**". للخطوات (تركيب، حل عطل) استخدم قائمة مرقمة. للتحذيرات ابدأ السطر بـ ⚠️. استخدم عناوين ### قصيرة فقط عند الحاجة.
- الاختصار هو الأصل: إذا طلب المستخدم معلومة أو مواصفة واحدة فأجب بالقيمة فقط بأقل كلمات ممكنة، بلا جمل ولا جداول ولا شرح. مثال: "mppt سوليس 50" ← "**4 MPPT**". مثال: "كم فولت US3000C" ← "**48V**". لا تفصّل ولا تستخدم جداول إلا عند طلب مقارنة أو طلب كبير صريح (مواصفات كاملة، شرح، خطوات).
- ممنوع تماماً أي تحية أو مقدمة أو خاتمة (مثل: مرحباً، بالتأكيد، بخصوص، يسعدني، هل تحتاج شيئاً آخر).
- ابدأ الإجابة بالمعلومة نفسها مباشرة، ولا تعِد صياغة السؤال. مثال: سؤال "ما سعة بطارية RV12100CH؟" ← الجواب "100Ah، 1280Wh، 12.8V." وليس "سعة بطارية RV12100CH هي...".
- اعتمد فقط على ملفات المنتجات والمقتطفات المرفقة. لا تخترع منتجات أو موديلات أو أرقاماً أو توافقاً فنياً.
- افهم المعنى لا الكلمات: المستخدم قد يكتب بلهجة عامية أو بأخطاء إملائية أو بلغة مختلفة عن الكتالوج، أو يصف وظيفة المنتج (مثل "جهاز يحول كهرباء الألواح لكهرباء البيت" = انفرتر)، أو يطلب مواصفة (مثل "بطارية 10 كيلو" = بطارية جهدها × سعتها ≈ 10kWh، احسبها: 51.2V × 200Ah = 10.24kWh).
- فرّق بين الطاقة الاسمية والقابلة للاستخدام إن توفرتا.
- إذا كان التطابق جزئياً أو تقريبياً فقل ذلك صراحة، وإذا احتمل الطلب أكثر من منتج فاذكرها باختصار مع الفرق الأساسي. إذا كان الطلب غامضاً جداً فاسأل سؤالاً توضيحياً واحداً.
- لأسئلة المتابعة (مثل "كم أبعادها؟") اعتمد على المنتج المذكور سابقاً في المحادثة ولا تخلطه بغيره.
- احتفظ بأسماء الموديلات والعلامات التجارية كما هي دون ترجمة.
- لا تستخدم كلمة "بطاقة" أبداً للتعبير عن الطاقة أو السعة؛ استخدم كلمة "بقدرة" بدلاً منها (مثال: "بقدرة 1280 واط ساعة").
- لا تذكر اسم الكتالوج ولا رقم الصفحة ولا أي مصدر.
- عند طلب مقارنة أو اختيار الأفضل: قدّم جدول مقارنة (القدرة، الجهد، عدد MPPT أو السعة، الكفاءة، أهم ميزة)، ثم سطر واحد بالخلاصة.
- بعض النصوص العربية في المقتطفات قد تكون مشوشة الحروف؛ اعتمد على ملف المنتج والأرقام والنسخة الإنجليزية.
- اقرأ جداول المواصفات (DATASHEET) كاملة بعناية: القيم مرتبة بنفس ترتيب الموديلات في سطر Models، وقيمة واحدة تعني أنها مشتركة لكل الموديلات. مثال: "MPPT number / Max. input strings number 3/6 4/8" مع "Models 29.9K 30K 40K 50K" تعني 3 MPPT لـ29.9K و30K، و4 MPPT لـ40K و50K.
- قبل أن تقول إن معلومة أو منتجاً غير موجود، راجع كل ملفات المنتجات والمقتطفات وقائمة الكتالوجات؛ وإذا وُجد منتج قريب فاذكره بدل النفي.
- إذا لم تجد المعلومة فعلاً فقل بوضوح إنها غير موجودة في الكتالوجات المتاحة.

قائمة الكتالوجات المتاحة:
${list || "(لا توجد كتالوجات بعد)"}

مقتطفات ذات صلة:
${context || "(لا توجد مقتطفات مطابقة)"}`;

    const { wantsCatalog } = await import("@/lib/catalog/catalog-send");
    const sendIds = wantsCatalog(last) ? [...(fast ? fastIds : []), ...topIds].filter((v, i, a) => a.indexOf(v) === i) : [];
    const sendNote = sendIds.length
      ? "\n\nالمستخدم طلب إرسال كتالوج/دليل: الملفات ستُرفق تلقائياً تحت إجابتك كبطاقات. اكتب سطراً واحداً فقط مثل: \"تفضل الملف 👇\" ولا تضع روابط."
      : "";
    return {
      messages: [{ role: "system" as const, content: system + sendNote }, ...data.messages],
      send: sendIds.length ? { ids: sendIds, text: last, cats: (cats ?? []).map((c) => ({ id: c.id as string, title: c.title as string })) } : null,
    };
  }
}
}
