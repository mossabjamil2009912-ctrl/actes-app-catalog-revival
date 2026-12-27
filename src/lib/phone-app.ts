/** True when the page is opened inside the ACTES phone app, which names itself in the browser signature. */
export function isPhoneApp(userAgent: string): boolean {
  return /\bACTESApp\//.test(userAgent);
}

/**
 * Marks the page for the phone app. The phone app draws one fixed back arrow of its own,
 * so pages hide their header arrows there (`.desk-app-back`) instead of showing two.
 */
export function markPhoneApp(): void {
  if (typeof navigator === "undefined" || !isPhoneApp(navigator.userAgent)) return;
  document.documentElement.setAttribute("data-actes-phone", "");
}
