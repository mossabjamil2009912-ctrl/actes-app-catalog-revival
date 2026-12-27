import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireWorkspaceAuth } from "./workspace-auth";
import { platformIds, canPublish, validateContent } from "./platforms";

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([requireWorkspaceAuth])
  .handler(async ({ context }) => {
    const roles = await context.supabase
      .from("social_user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (roles.error) throw new Error("تعذر التحقق من صلاحياتك.");
    const roleNames = context.sharedPublisher ? roles.data.filter((r) => r.role === "publisher").map((r) => r.role) : roles.data.map((r) => r.role);
    if (roleNames.length === 0)
      return {
        roles: roleNames,
        posts: [],
        accounts: [],
        media: [],
        timezone: null,
        telegramReady: false,
        schedulerReady: false,
      };
    const [posts, accounts, media, settings] = await Promise.all([
      context.supabase
        .from("social_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      context.supabase
        .from("social_accounts")
        .select("*")
        .order("created_at", { ascending: false }),
      context.supabase
        .from("social_media_assets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      context.supabase.from("social_workspace_settings").select("timezone").eq("id", true).maybeSingle(),
    ]);
    if (posts.error || accounts.error || media.error || settings.error)
      throw new Error("تعذر تحميل بيانات مساحة العمل.");
    return {
      roles: roleNames,
      posts: posts.data,
      accounts: accounts.data,
      media: media.data,
      timezone: settings.data?.timezone ?? null,
      telegramReady: Boolean(process.env["TELEGRAM_API_KEY"]),
      schedulerReady: false,
    };
  });
export const saveDraft = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(
    z.object({
      id: z.string().uuid().optional(),
      content: z.string().max(10000),
      platforms: z.array(z.enum(platformIds)),
      account_ids: z.array(z.string().uuid()),
      media_ids: z.array(z.string().uuid()),
      variants: z.record(z.string(), z.string()),
    }),
  )
  .handler(async ({ context, data }) => {
    const access = await context.supabase.rpc("social_is_member", { _user_id: context.userId });
    if (access.error || !access.data) throw new Error("ليس لديك تصريح لحفظ المحتوى.");
    const values = {
      content: data.content,
      platforms: data.platforms,
      account_ids: data.account_ids,
      media_ids: data.media_ids,
      variants: data.variants,
      updated_at: new Date().toISOString(),
    };
    const result = data.id
      ? await context.supabase
          .from("social_posts")
          .update(values)
          .eq("id", data.id)
          .eq("status", "draft")
          .select()
          .single()
      : await context.supabase
          .from("social_posts")
          .insert({ ...values, created_by: context.userId })
          .select()
          .single();
    if (result.error) throw new Error("تعذر حفظ المسودة. تحقق من صلاحياتك ثم حاول مجددًا.");
    return result.data;
  });
export const addAccount = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(
    z.object({
      platform: z.enum(platformIds),
      name: z.string().trim().min(1).max(100),
      destination: z.string().trim().max(500),
    }),
  )
  .handler(async ({ context, data }) => {
    if (context.sharedPublisher) throw new Error("تعذر التحقق من صلاحية إدارة الحسابات.");
    const role = await context.supabase.rpc("social_has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (role.error || !role.data) throw new Error("تعذر التحقق من صلاحية إدارة الحسابات.");
    const result = await context.supabase
      .from("social_accounts")
      .insert({
        ...data,
        created_by: context.userId,
        status:
          data.platform === "whatsapp" || data.platform === "tiktok" ? "manual" : "setup_required",
      })
      .select()
      .single();
    if (result.error) throw new Error("تعذر إضافة وجهة النشر.");
    return result.data;
  });
export const removeAccount = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    if (context.sharedPublisher) throw new Error("تعذر التحقق من صلاحية إدارة الحسابات.");
    const role = await context.supabase.rpc("social_has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (role.error || !role.data) throw new Error("تعذر التحقق من صلاحية إدارة الحسابات.");
    const result = await context.supabase.from("social_accounts").delete().eq("id", data.id);
    if (result.error) throw new Error("تعذر حذف الوجهة.");
    return { ok: true };
  });
export const deleteDraft = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const result = await context.supabase
      .from("social_posts")
      .delete()
      .eq("id", data.id)
      .eq("status", "draft")
      .select("id");
    if (result.error || result.data.length === 0) throw new Error("تعذر حذف المسودة.");
    return { ok: true };
  });
export const updateTimezone = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(z.object({ timezone: z.string().min(1).max(100) }))
  .handler(async ({ context, data }) => {
    const admin = await context.supabase.rpc("social_has_role", { _user_id: context.userId, _role: "admin" });
    if (context.sharedPublisher || admin.error || !admin.data) throw new Error("تعديل التوقيت للمدير فقط.");
    try {
      new Intl.DateTimeFormat("en", { timeZone: data.timezone }).format();
    } catch {
      throw new Error("منطقة زمنية غير صالحة.");
    }
    const result = await context.supabase
      .from("social_workspace_settings")
      .upsert({ id: true, timezone: data.timezone });
    if (result.error) throw new Error("تعذر حفظ التوقيت؛ هذه العملية للمدير.");
    return { ok: true };
  });
export const registerMedia = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(
    z.object({
      path: z.string(),
      name: z.string().min(1).max(250),
      mime_type: z.enum(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"]),
      size_bytes: z
        .number()
        .positive()
        .max(250 * 1024 * 1024),
    }),
  )
  .handler(async ({ context, data }) => {
    if (!data.path.startsWith(`${context.userId}/`)) throw new Error("وجهة الملف غير مسموحة.");
    const result = await context.supabase
      .from("social_media_assets")
      .insert({ ...data, created_by: context.userId })
      .select()
      .single();
    if (result.error) throw new Error("تعذر تسجيل الملف.");
    return result.data;
  });
export const publishDraft = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const roles = await context.supabase
      .from("social_user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (roles.error || !canPublish(roles.data.map((r) => r.role)))
      throw new Error("النشر متاح للمدير ومسؤول النشر فقط.");
    const post = await context.supabase.from("social_posts").select("*").eq("id", data.id).single();
    if (post.error) throw new Error("المنشور غير موجود.");
    if (post.data.status !== "draft")
      throw new Error("بدأت معالجة هذا المنشور؛ لا تعِد إرساله لتجنب التكرار.");
    const selected = platformIds.filter((id) => post.data.platforms.includes(id));
    const problems = validateContent(post.data.content, selected, post.data.media_ids.length);
    if (problems.length) throw new Error(problems.join(" "));
    const lock = await context.supabase
      .from("social_posts")
      .update({ status: "publishing" })
      .eq("id", data.id)
      .eq("status", "draft")
      .select("id");
    if (lock.error || lock.data.length !== 1) throw new Error("المنشور قيد المعالجة بالفعل.");
    const accounts = await context.supabase
      .from("social_accounts")
      .select("*")
      .in("id", post.data.account_ids);
    if (accounts.error) throw new Error("تعذر قراءة الحسابات.");
    const { publishTargets } = await import("./publishing.server");
    const results = await publishTargets(context.supabase, post.data, selected, accounts.data);
    const state = results.some((r) => r.state === "pending_verification")
      ? "pending_verification"
      : results.some((r) => r.state === "manual_pending")
        ? "manual_pending"
        : results.every((r) => r.state === "published")
          ? "published"
          : "failed";
    const updated = await context.supabase
      .from("social_posts")
      .update({ status: state, results, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (updated.error) throw new Error("نتيجة النشر تحتاج مراجعة قبل إعادة المحاولة.");
    return { results, status: state };
  });

export const prepareMediaUpload = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(z.object({ name: z.string().min(1).max(250) }))
  .handler(async ({ context, data }) => {
    const member = await context.supabase.rpc("social_is_member", { _user_id: context.userId });
    if (member.error || !member.data) throw new Error("رفع الملفات لفريق أكتس فقط.");
    const path = `${context.userId}/${crypto.randomUUID()}-${data.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const signed = await context.supabase.storage.from("actes-media").createSignedUploadUrl(path);
    if (signed.error) throw new Error("تعذر تجهيز رفع الملف.");
    return { path, token: signed.data.token };
  });
export const getMediaUrl = createServerFn({ method: "GET" })
  .middleware([requireWorkspaceAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const member = await context.supabase.rpc("social_is_member", { _user_id: context.userId });
    if (member.error || !member.data) throw new Error("الملفات لفريق أكتس فقط.");
    const media = await context.supabase.from("social_media_assets").select("path,name").eq("id", data.id).single();
    if (media.error) throw new Error("الملف غير موجود.");
    const signed = await context.supabase.storage.from("actes-media").createSignedUrl(media.data.path, 3600);
    if (signed.error) throw new Error("تعذر تحميل الملف.");
    return { url: signed.data.signedUrl };
  });
