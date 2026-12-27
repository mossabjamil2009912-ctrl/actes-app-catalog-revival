export const platformIds = [
  "facebook",
  "instagram",
  "telegram",
  "tiktok",
  "whatsapp",
  "x",
  "linkedin",
  "youtube",
] as const;
export type PlatformId = (typeof platformIds)[number];
export const platforms: {
  id: PlatformId;
  name: string;
  mode: "automatic" | "manual";
  note: string;
  enNote: string;
  needs: string;
}[] = [
  {
    id: "facebook",
    name: "Facebook",
    mode: "automatic",
    note: "صفحات الشركة",
    enNote: "Company pages",
    needs:
      "حساب مدير الصفحة، تطبيق Meta، وتفويض pages_manage_posts. الحساب الشخصي غير مدعوم للنشر الآلي.",
  },
  {
    id: "instagram",
    name: "Instagram",
    mode: "automatic",
    note: "حساب احترافي",
    enNote: "Professional account",
    needs:
      "حساب Business أو Creator، وتفويض instagram_business_content_publish. النص وحده لا يكفي للنشر.",
  },
  {
    id: "telegram",
    name: "Telegram",
    mode: "automatic",
    note: "قنوات البوت",
    enNote: "Bot channels",
    needs:
      "بوت من BotFather وربطه في Lovable، ثم إضافته مديرًا للقناة بصلاحية نشر الرسائل. أدخل معرّف القناة كوجهة.",
  },
  {
    id: "tiktok",
    name: "TikTok",
    mode: "manual",
    note: "إكمال يدوي",
    enNote: "Manual completion",
    needs:
      "جهّز الفيديو وأكمل النشر في TikTok. Direct Post لا يُعتمد للتطبيق الداخلي؛ Upload يحتاج موافقة منفصلة.",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    mode: "manual",
    note: "حالات وقنوات يدويًا",
    enNote: "Status & channels",
    needs:
      "لا مفاتيح مطلوبة. انسخ النص وشارك/نزّل الوسائط ثم اختر الحالة أو القناة وانشر داخل WhatsApp.",
  },
  {
    id: "x",
    name: "X",
    mode: "automatic",
    note: "تفويض الكتابة",
    enNote: "Write permission",
    needs:
      "تطبيق مطوّر بصلاحية المستخدم وtweet.write؛ موصل القراءة App-only Bearer لا ينشر. الوصول قد يكون مدفوعًا.",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    mode: "automatic",
    note: "حساب أو صفحة",
    enNote: "Profile or page",
    needs:
      "w_member_social للحساب أو w_organization_social مع دور مدير للصفحة. اعتمد الصلاحيات قبل النشر.",
  },
  {
    id: "youtube",
    name: "YouTube",
    mode: "automatic",
    note: "فيديو وShorts",
    enNote: "Video & Shorts",
    needs:
      "مشروع Google Cloud وYouTube Data API v3 وعميل OAuth Web؛ youtube.upload وتفويض القناة. API Key وحده لا يرفع.",
  },
];
export function canPublish(roles: readonly string[]) {
  return roles.includes("admin") || roles.includes("publisher");
}
export function canEdit(roles: readonly string[]) {
  return canPublish(roles) || roles.includes("editor");
}
export function manualState() {
  return "manual_pending";
}
export function validateContent(
  text: string,
  selected: readonly PlatformId[],
  mediaCount: number,
  videoCount = 0,
): string[] {
  const errors: string[] = [];
  if (!text.trim() && mediaCount === 0) errors.push("أضف نصًا أو ملفًا للمنشور.");
  if (selected.length === 0) errors.push("اختر منصة واحدة على الأقل.");
  if (selected.includes("youtube") && videoCount === 0) errors.push("يوتيوب يحتاج ملف فيديو.");
  if (selected.includes("instagram") && mediaCount === 0)
    errors.push("إنستغرام يحتاج صورة أو فيديو.");
  if (selected.includes("tiktok") && mediaCount === 0) errors.push("أرفق محتوى مرئيًا لتيك توك.");
  return errors;
}
