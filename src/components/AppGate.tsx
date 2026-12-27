import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { getAppGate, unlockAppGate } from "@/lib/app-gate.functions";
import logoAsset from "@/assets/actes-logo.png.asset.json";

const KEY = ["app-gate"];

/** The one entry code: nothing inside renders until this browser has entered it. */
export function AppGate({ initial, children }: { initial?: boolean; children: ReactNode }) {
  const check = useServerFn(getAppGate);
  const unlock = useServerFn(unlockAppGate);
  const client = useQueryClient();
  const [code, setCode] = useState("");
  const gate = useQuery({
    queryKey: KEY,
    queryFn: () => check(),
    ...(initial === undefined ? {} : { initialData: { unlocked: initial } }),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const enter = useMutation({
    mutationFn: (value: string) => unlock({ data: { code: value } }),
    onSuccess: (result) => {
      if (!result.ok) return;
      setCode("");
      client.setQueryData(KEY, { unlocked: true });
    },
  });
  if (gate.data?.unlocked) return <>{children}</>;
  const message = enter.data && !enter.data.ok ? enter.data.message : enter.error ? "تعذر الدخول؛ تحقق من الاتصال ثم حاول مجددًا." : "";
  return (
    <main dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-xs space-y-6">
        <img src={logoAsset.url} alt="أكتس — ACTES" width={507} height={221} className="mx-auto h-auto w-40" />
        {gate.isPending ? (
          <p role="status" className="text-center text-sm text-muted-foreground">جاري الفتح...</p>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (code) enter.mutate(code);
            }}
          >
            <label htmlFor="app-gate-code" className="block text-sm font-semibold text-foreground">رمز الدخول</label>
            <div className="relative">
              <Lock aria-hidden="true" className="absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" />
              <input
                id="app-gate-code"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                autoFocus
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className="h-11 w-full rounded-md border border-input bg-background pr-9 pl-3 text-foreground outline-hidden focus:ring-2 focus:ring-ring"
              />
            </div>
            {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
            <button
              type="submit"
              disabled={!code || enter.isPending}
              className="h-11 w-full rounded-md bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              {enter.isPending ? "جاري الدخول..." : "دخول"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
