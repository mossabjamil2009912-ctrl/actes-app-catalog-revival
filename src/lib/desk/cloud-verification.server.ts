import { createHmac, randomInt, randomUUID } from "node:crypto";
import { cloudSession, verificationHash } from "@/lib/desk/actes-cloud.server";
import { supabaseAdmin as db } from "@/lib/desk/db.server";

/** Only reserved, linked requests reach the SMS provider; limits survive worker restarts. */
export async function requestCloudVerification(phone: string, forAccount = false) {
  const key = process.env["QUICKCONNECT_API_KEY"];
  const secret = process.env["ACTES_CLOUD_SESSION_SECRET"];
  if (!key || !secret) throw new Error("خدمة التحقق غير متاحة الآن");
  const session = await cloudSession();
  const id = randomUUID(),
    code = String(randomInt(100000, 1000000));
  // A signed-in account may verify any valid number; an anonymous request only a station's number.
  const { data: status, error } = await db.rpc(
    forAccount ? "reserve_cloud_account_verification" : "reserve_cloud_verification",
    {
    p_id: id,
    p_phone: phone.replace(/\D/g, ""),
    p_hash: verificationHash(id, code, secret),
    p_requester: createHmac("sha256", secret)
      .update(`requester:${forAccount ? session.data.userId : session.id}`)
      .digest("hex"),
    },
  );
  if (error) throw new Error("تعذر طلب التحقق؛ حاول لاحقاً");
  if (status !== "reserved") {
    return {
      ready: false,
      message: "تعذر إرسال رمز الآن. انتظر قليلاً، أو تواصل مع الدعم للتأكد من ربط رقمك.",
    };
  }
  let accepted = false;
  try {
    const res = await fetch(
      "https://aalcgjgocszngpcqzjih.supabase.co/functions/v1/public-api/messages",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": id,
        },
        body: JSON.stringify({
          to: phone,
          body: `ACTES Cloud: رمز التحقق ${code}. صالح لمدة 5 دقائق. لا تشاركه مع أحد.`,
          channel: "sms",
        }),
        signal: AbortSignal.timeout(10000),
      },
    );
    const text = await res.text();
    accepted = res.ok;
    if (text.trim()) {
      const result = JSON.parse(text) as { ok?: boolean; success?: boolean };
      accepted = accepted && result.ok !== false && result.success !== false;
    }
  } catch {
    accepted = false;
  }
  if (!accepted) {
    await db
      .from("cloud_verifications")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", id);
    throw new Error("تعذر إرسال الرمز؛ حاول لاحقاً");
  }
  // An account keeps its sign-in while it verifies a number; an anonymous request starts clean.
  if (!forAccount) await session.clear();
  await session.update({ challengeId: id });
  return { ready: true, message: "أرسلنا رمز التحقق إلى رقمك. أدخله لفتح محطتك." };
}
