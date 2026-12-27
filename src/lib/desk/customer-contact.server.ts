import { useSession } from "@tanstack/react-start/server";

/** Remember contact labels only: no identity, quote IDs or private-history capability. */
export function rememberedCustomerContact() {
  const password = process.env["QUOTE_SESSION_SECRET"];
  if (!password || password.length < 32) throw new Error("تعذر الدخول الآن");
  return useSession<{ contactPhone?: string; name?: string }>({
    name: "actes-remembered-customer-contact",
    password,
    maxAge: 365 * 86400,
    cookie: { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" },
  });
}