/** True when the page is opened inside the ACTES phone app, which names itself in the browser signature. */
export function isPhoneApp(userAgent: string): boolean {
  return /\bACTESApp\//.test(userAgent);
}

/** The address marker the phone app's browser preview adds, since a browser frame cannot change its signature. */
export const PHONE_FRAME_PARAM = "actesPhone";
const PHONE_FRAME_KEY = "actes-phone-frame";

/** True for a page framed by the phone app's preview: only a framed page may claim it, never a top-level tab. */
export function isPhoneFrame(search: string, framed: boolean, remembered: boolean): boolean {
  return framed && (remembered || new URLSearchParams(search).has(PHONE_FRAME_PARAM));
}

/**
 * Marks the page for the phone app. The phone app draws one fixed back arrow of its own,
 * so pages hide their arrows there (`.desk-app-back`) instead of showing two.
 */
export function markPhoneApp(): void {
  if (typeof navigator === "undefined") return;
  let phone = isPhoneApp(navigator.userAgent);
  if (!phone) {
    try {
      const framed = window.self !== window.top;
      phone = isPhoneFrame(window.location.search, framed, sessionStorage.getItem(PHONE_FRAME_KEY) === "1");
      // In-page moves drop the marker from the address, so a reload inside the frame still knows.
      if (phone) sessionStorage.setItem(PHONE_FRAME_KEY, "1");
    } catch {
      phone = false;
    }
  }
  if (phone) document.documentElement.setAttribute("data-actes-phone", "");
}
