export const OFFICE_PRINT_MAX_BYTES = 15 * 1024 * 1024;

export async function validateOfficePdf(file: Blob) {
  if (file.size < 100 || file.size > OFFICE_PRINT_MAX_BYTES ||
      new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()) !== "%PDF-") {
    throw new Error("اختر ملف PDF صالحاً لا يتجاوز 15 ميغابايت");
  }
}

/** Office printing is for admins and signed-in team members; the customer path never prints. */
export function officePrintAllowed(access: { mode?: string; teamId?: string; customer?: boolean; phone?: string }) {
  if (access.customer) return false;
  return access.mode === "admin" || (access.mode === "user" && Boolean(access.teamId));
}
