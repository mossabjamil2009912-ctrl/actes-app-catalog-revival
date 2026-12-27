// Pure validation for the bot server (n8n) URL — shared by server and UI, no secrets here.
export const N8N_URL = "https://n8n.srv1994780.hstgr.cloud"; // fixed, not editable
// No source-project fallback. Native installations need an explicit service URL.
export const DEFAULT_FRONTEND_URL = "";
// Saved addresses on shared hosting belong to another copy of this app; they never win over this deployment.
const HOSTED_COPY_SUFFIXES = [".lovable.app", ".lovableproject.com", ".vercel.app"];

/** True when a saved address points at a hosted copy other than the one currently opened. */
export function isForeignHostedCopy(savedUrl: string, currentOrigin: string): boolean {
  let savedHost: string;
  try {
    savedHost = new URL(savedUrl).host.toLowerCase();
  } catch {
    return false;
  }
  if (!HOSTED_COPY_SUFFIXES.some((suffix) => savedHost.endsWith(suffix))) return false;
  try {
    return new URL(currentOrigin).host.toLowerCase() !== savedHost;
  } catch {
    return true;
  }
}

// Web imports use their own deployment; native shells keep an explicit service setting.
export function deploymentFrontendUrl(origin: string): string {
  try {
    const url = new URL(origin);
    // A currently opened host may share a historical name; only saved aliases move.
    if (/^https?:$/.test(url.protocol))
      return url.origin;
  } catch {
    // Native/custom protocols do not identify a web server.
  }
  return DEFAULT_FRONTEND_URL;
}

// Keep imported settings intact while resolving source-project addresses locally.
export function resolveFrontendUrl(input: string | null | undefined, currentOrigin = DEFAULT_FRONTEND_URL): string {
  const destination = deploymentFrontendUrl(currentOrigin);
  const normalized = input ? normalizeServerUrl(input) : null;
  if (!normalized?.ok) return destination;
  return isForeignHostedCopy(normalized.url, destination) ? destination : normalized.url;
}

/** Outbound links never use an arbitrary forwarded host or an old-project fallback. */
export function outboundAppOrigin(requestUrl: string, configured?: string): string {
  const candidate = configured?.trim() || new URL(requestUrl).origin;
  const normalized = normalizeServerUrl(candidate);
  if (!normalized.ok) throw new Error("اضبط PUBLIC_APP_URL برابط التطبيق المنشور لإرسال روابط الملفات");
  return normalized.url;
}

export function normalizeServerUrl(
  input: string,
): { ok: true; url: string } | { ok: false; error: string } {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return { ok: false, error: "الرابط غير صالح" };
  }
  if (u.protocol !== "https:") return { ok: false, error: "يجب أن يبدأ الرابط بـ https://" };
  if (u.username || u.password)
    return { ok: false, error: "لا تضع اسم مستخدم أو كلمة مرور داخل الرابط" };
  if ((u.pathname !== "/" && u.pathname !== "") || u.search || u.hash)
    return { ok: false, error: "اكتب عنوان الخادم فقط بدون مسار" };
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !h.includes(".") ||
    h === "localhost" ||
    /\.(local|internal|localhost|lan|home|corp)$/.test(h)
  )
    return { ok: false, error: "لا يُسمح بالعناوين المحلية أو الداخلية" };
  if (/^\d+(\.\d+){3}$/.test(h)) {
    const [a = 0, b = 0] = h.split(".").map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    )
      return { ok: false, error: "لا يُسمح بالعناوين المحلية أو الداخلية" };
  }
  if (h.includes(":")) return { ok: false, error: "استخدم اسم نطاق بدلاً من عنوان IPv6" };
  return { ok: true, url: `https://${u.host}` };
}
