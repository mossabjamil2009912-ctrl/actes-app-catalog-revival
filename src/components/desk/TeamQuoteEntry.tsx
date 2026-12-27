import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAccess } from "@/lib/desk/quote-access.functions";
import { QuoteBuilder } from "./QuoteBuilder";
import { UserLoginForm } from "./UserLoginForm";

export function TeamQuoteEntry() {
  const get = useServerFn(getAccess);
  const access = useQuery({ queryKey: ["team-entry"], queryFn: () => get(), retry: false });
  if (access.isPending) return <p role="status" className="p-6 text-center">جاري التحقق من الدخول…</p>;
  if (access.data?.mode !== "user") return <div className="mx-auto max-w-sm space-y-4 p-6">
    <h1 className="text-center text-lg font-bold">مسار الإدارة</h1>
    <UserLoginForm onOk={() => { void access.refetch(); }} />
  </div>;
  return <QuoteBuilder pw="" userMode presetPhone="" />;
}