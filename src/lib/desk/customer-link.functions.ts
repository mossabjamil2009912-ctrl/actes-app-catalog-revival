import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseVisibility } from "@/lib/desk/customer-link";

/** Opens the customer link: quote-only session; the shared URL asks for a contact number; legacy signed links remain supported. */
export const enterCustomer = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ t: z.string().max(80).optional(), q: z.string().max(24000).optional(), phone: z.string().max(30).optional(), name: z.string().trim().min(2, "اكتب اسمك").max(120).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { quoteSession } = await import("@/lib/desk/quote-access.server");
    const { readCustomerToken, readCustomerQuoteState, customerContactSession } = await import("@/lib/desk/customer-link.server");
    const { normalizeYemeniPhone } = await import("@/lib/desk/study-sms");
    const { rememberedCustomerContact } = await import("./customer-contact.server");
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    const remembered = await rememberedCustomerContact();
    const raw = data.t ? readCustomerToken(data.t, process.env["BOT_INGEST_SECRET"]) : null;
    const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
    const previous = session.data.customer ? session.data : {};
    const previousPhone = normalizeYemeniPhone(previous.contactPhone ?? previous.phone ?? "");
    const phone = raw ? normalizeYemeniPhone(raw) : data.phone !== undefined
      ? customerContactSession(data.phone).contactPhone
      : previousPhone || remembered.data.contactPhone || null;
    const sameCustomer = Boolean(phone && phone === previousPhone);
    const name = data.name ?? (sameCustomer ? previous.name : undefined)
      ?? (phone === remembered.data.contactPhone ? remembered.data.name : undefined) ?? null;
    if (data.phone !== undefined && !name) throw new Error("اكتب اسمك");
    const keep = sameCustomer ? previous.quoteIds ?? [] : [];
    await session.clear();
    await session.update(
      { mode: "user", customer: true, quoteIds: keep,
        ...(phone ? { contactPhone: phone } : {}),
        ...(raw || (sameCustomer && previous.phone) ? { phone: phone! } : {}),
        ...(sameCustomer && previous.supportSince ? { supportSince: previous.supportSince } : {}),
        ...(name ? { name } : {}),
      },
    );
    if (phone && name) await remembered.update({ contactPhone: phone, name });
    const { quoteStateSchema } = await import("@/lib/desk/customer-quote-engine");
    const initial =
      raw && data.q
        ? quoteStateSchema.safeParse(
            readCustomerQuoteState(raw, data.q, process.env["BOT_INGEST_SECRET"]),
          )
        : null;
    return { phone, name, initialState: initial?.success ? initial.data : null };
  });

export const getCustomerVisibility = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/lib/desk/db.server");
  const { data } = await supabaseAdmin
    .from("desk_app_settings")
    .select("text_value")
    .eq("key", "customer_visibility")
    .maybeSingle();
  return parseVisibility(data?.text_value);
});

export const saveCustomerVisibility = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ pw: z.string().max(200), hidden: z.array(z.string().max(100)).max(2000) }).parse(d),
  )
  .handler(async ({ data }) => {
    if (!(await (await import("@/lib/app-gate.server")).staffAccess(data.pw)))
      throw new Error("كلمة المرور غير صحيحة");
    const { supabaseAdmin } = await import("@/lib/desk/db.server");
    const { error } = await supabaseAdmin.from("desk_app_settings").upsert({
      key: "customer_visibility",
      value: 0,
      text_value: JSON.stringify({ hidden: data.hidden }),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** «متابعة الشراء» from the customer link: one pending order for a quote this visitor made (or an admin preview). */
export const createCustomerOrder = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        pw: z.string().max(200),
        quote_id: z.string().uuid(),
        name: z.string().trim().min(2).max(120),
        method: z.enum(["network", "wallet", "cod"]),
        detail: z.string().max(120),
        phone: z.string().max(30),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { requireQuoteAccess } = await import("@/lib/desk/quote-access.server");
    const { normalizeYemeniPhone } = await import("@/lib/desk/study-sms");
    const { methodText } = await import("@/lib/desk/customer-buy");
    const access = await requireQuoteAccess(
      data.pw,
      process.env["DASHBOARD_PASSWORD"],
      process.env["QUOTE_SESSION_SECRET"],
    );
    if (access.mode === "user" && !(access.session?.data.quoteIds ?? []).includes(data.quote_id))
      throw new Error("غير مصرح");
    const phone = normalizeYemeniPhone(access.session?.data.customer
      ? access.session.data.contactPhone ?? access.session.data.phone ?? data.phone : data.phone);
    const name = access.session?.data.customer ? access.session.data.name ?? data.name : data.name;
    if (!phone) throw new Error("رقم الجوال اليمني غير صحيح");
    if (data.method !== "cod" && data.detail.trim().length < 2)
      throw new Error("اكتب الاسم المطلوب");
    const { supabaseAdmin } = await import("@/lib/desk/db.server");
    const { data: q, error: qe } = await supabaseAdmin
      .from("quotes")
      .select("quote_no,total,city")
      .eq("id", data.quote_id)
      .maybeSingle();
    if (qe || !q) throw new Error("عرض السعر غير موجود");
    const { error } = await supabaseAdmin.from("orders").insert({
      phone,
      name,
      city: q.city,
      amount: `$${Number(q.total).toLocaleString("en-US")}`,
      details: `عرض سعر ${q.quote_no} — من رابط العملاء`,
      invoice_no: q.quote_no,
      method: methodText(data.method, data.detail),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** «إرشيف عروض العملاء»: everyone who made a quote through the customer link, with their quotes. */
export const listCustomerQuotes = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string() }).parse(d))
  .handler(async ({ data }) => {
    if (!(await (await import("@/lib/app-gate.server")).staffAccess(data.pw))) throw new Error("كلمة المرور غير صحيحة");
    const { supabaseAdmin } = await import("@/lib/desk/db.server");
    const { groupCustomerQuotes } = await import("@/lib/desk/customer-quotes");
    const { data: rows, error } = await supabaseAdmin
      .from("quotes")
      .select("id,quote_no,customer_name,phone,city,total,items,notes,created_at")
      .eq("created_via", "customer")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return groupCustomerQuotes(
      (rows ?? []).map((r) => ({
        ...r,
        total: Number(r.total),
        items: (Array.isArray(r.items) ? r.items : []) as {
          name: string;
          qty: number;
          price: number;
          unit: string | null;
        }[],
      })),
    );
  });
