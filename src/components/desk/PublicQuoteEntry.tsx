import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { enterPublicCalculation } from "@/lib/desk/public-calculation.functions";
import { PrintAccess } from "@/lib/desk/print-access";
import { QuoteBuilder } from "./QuoteBuilder";
import { Button } from "./ui/button";

export function PublicQuoteEntry() {
  const enter = useServerFn(enterPublicCalculation);
  const { mutate, isSuccess, isError } = useMutation({ mutationFn: () => enter(), retry: false });
  useEffect(() => { mutate(); }, [mutate]);
  if (!isSuccess) return <div className="space-y-3 p-6 text-center">
    <p role={isError ? "alert" : "status"}>{isError ? "تعذر فتح الحاسبة؛ أعد المحاولة." : "جارٍ فتح حاسبة عرض السعر…"}</p>
    {isError && <Button onClick={() => mutate()}>إعادة المحاولة</Button>}
  </div>;
  return <PrintAccess.Provider value={false}><QuoteBuilder pw="" userMode publicMode presetPhone="" /></PrintAccess.Provider>;
}