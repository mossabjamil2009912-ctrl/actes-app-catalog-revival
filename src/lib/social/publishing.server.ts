import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { PlatformId } from "./platforms";
type Post = Database["public"]["Tables"]["social_posts"]["Row"];
type Account = Database["public"]["Tables"]["social_accounts"]["Row"];
export type TargetResult = {
  platform: string;
  account: string;
  state: string;
  message: string;
  providerId?: string;
};
export async function publishTargets(
  client: SupabaseClient<Database>,
  post: Post,
  selected: PlatformId[],
  accounts: Account[],
): Promise<TargetResult[]> {
  const results: TargetResult[] = [];
  for (const platform of selected) {
    if (platform === "whatsapp" || platform === "tiktok") {
      results.push({
        platform,
        account: platform,
        state: "manual_pending",
        message: "المحتوى جاهز للإكمال اليدوي. فتح المشاركة لا يؤكد النشر.",
      });
      continue;
    }
    const targets = accounts.filter((a) => a.platform === platform);
    if (targets.length === 0) {
      results.push({
        platform,
        account: platform,
        state: "failed",
        message: "اختر حسابًا وتأكد من تفويضه قبل النشر.",
      });
      continue;
    }
    for (const account of targets) {
      if (
        platform !== "telegram" ||
        !process.env["TELEGRAM_API_KEY"] ||
        !process.env["LOVABLE_API_KEY"]
      ) {
        results.push({
          platform,
          account: account.name,
          state: "failed",
          message: "ربط النشر الرسمي لهذه الوجهة لم يكتمل؛ لم يُرسل أي طلب نشر.",
        });
        continue;
      }
      if (post.media_ids.length > 0) {
        results.push({
          platform,
          account: account.name,
          state: "failed",
          message: "نشر وسائط Telegram يحتاج تجهيز رفع الوسائط؛ لم يُرسل المحتوى.",
        });
        continue;
      }
      if (!account.destination || post.content.length > 4096) {
        results.push({
          platform,
          account: account.name,
          state: "failed",
          message: "تحقق من معرّف القناة وحد النص 4096 حرفًا.",
        });
        continue;
      }
      try {
        const response = await fetch("https://connector-gateway.lovable.dev/telegram/sendMessage", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`,
            "X-Connection-Api-Key": process.env["TELEGRAM_API_KEY"],
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ chat_id: account.destination, text: post.content }),
        });
        const body: unknown = await response.json();
        if (
          !response.ok ||
          !body ||
          typeof body !== "object" ||
          !("ok" in body) ||
          body.ok !== true
        ) {
          results.push({
            platform,
            account: account.name,
            state: "failed",
            message: "رفض Telegram الطلب. تحقق من معرّف القناة وصلاحية البوت.",
          });
          continue;
        }
        const result = "result" in body ? body.result : null;
        if (
          result &&
          typeof result === "object" &&
          "message_id" in result &&
          typeof result.message_id === "number"
        )
          results.push({
            platform,
            account: account.name,
            state: "published",
            message: "أكد Telegram نشر الرسالة.",
            providerId: String(result.message_id),
          });
        else
          results.push({
            platform,
            account: account.name,
            state: "pending_verification",
            message: "لم يصل معرف رسالة مؤكد؛ لا تعِد الإرسال قبل المراجعة.",
          });
      } catch {
        results.push({
          platform,
          account: account.name,
          state: "pending_verification",
          message: "انقطع الاتصال؛ قد يكون الطلب أُرسل. راجع القناة قبل الإعادة.",
        });
      }
    }
  }
  for (const result of results) {
    const account = accounts.find(
      (a) => a.name === result.account && a.platform === result.platform,
    );
    const saved = await client
      .from("social_publish_attempts")
      .insert({
        post_id: post.id,
        platform: result.platform,
        state: result.state,
        message: result.message,
        account_id: account?.id ?? null,
        provider_id: result.providerId ?? null,
      });
    if (saved.error) throw new Error("تعذر حفظ نتيجة النشر؛ يلزم التحقق قبل الإعادة.");
  }
  return results;
}
