/** Pages that belong to the imported Customer Desk app (theme, providers, assistant). */
const PREFIXES = ["/desk", "/engineers", "/acts", "/cloud", "/customer", "/noc", "/user", "/station", "/r", "/reset-password"];
export function isDeskPath(path: string): boolean {
  return PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
/** Staff pages opened from the launcher; public customer links never show the launcher exit. */
export function isDeskStaffPath(path: string): boolean {
  return path === "/desk" || path.startsWith("/desk/") || path === "/engineers";
}
