import type { QuoteState } from "@/lib/desk/customer-quote-engine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SupportAlerts } from "@/components/desk/SupportAlerts";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import { useServerFn } from "@tanstack/react-start";
import { QuoteBuilder } from "@/components/desk/QuoteBuilder";
import { CustomerVisLayer } from "@/components/desk/CustomerVisLayer";
import {
  enterCustomer,
  getCustomerVisibility,
  saveCustomerVisibility,
} from "@/lib/desk/customer-link.functions";
import { toggleHidden } from "@/lib/desk/customer-link";
import { CustomerStart } from "@/components/desk/CustomerSupportChat";
import { useBackLayer } from "@/lib/desk/use-back-layer";
import { enterCustomerMode } from "@/lib/desk/customer-mode";
import { PrintAccess } from "@/lib/desk/print-access";
import { CustomerQuestionVoice, CustomerQuestionVoiceProvider, useCustomerQuestionVoice } from "@/components/desk/CustomerQuestionVoice";

/** Public entry creates a customer session; CRM previews never replace the admin session. */
export function CustomerExperience(props: {
  pw?: string;
  editing?: boolean;
  publicEntry?: boolean;
}) {
  const voice = useCustomerQuestionVoice();
  if (voice) return <CustomerExperienceContent {...props} />;
  return <CustomerQuestionVoiceProvider><CustomerExperienceContent {...props} /></CustomerQuestionVoiceProvider>;
}

function CustomerExperienceContent({
  pw = "",
  editing = false,
  publicEntry = false,
}: {
  pw?: string;
  editing?: boolean;
  publicEntry?: boolean;
}) {
  const enter = useServerFn(enterCustomer),
    getVis = useServerFn(getCustomerVisibility),
    saveVis = useServerFn(saveCustomerVisibility);
  const [ready, setReady] = useState<{
    phone: string | null;
    name?: string | null;
    initialState?: QuoteState | null;
  } | null>(null);
  const [entryPhone, setEntryPhone] = useState("");
  const [entryName, setEntryName] = useState("");
  const entry = useMutation({
    mutationFn: () => enter({ data: { phone: ready?.phone || entryPhone, name: entryName.trim() } }),
    onSuccess: (result) => setReady(result),
  });
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [error, setError] = useState("");
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  const pending = useRef(Promise.resolve());
  const [systems, setSystems] = useState(false);
  const [chatOpen, setChatOpen] = useState(false),
    [openReq, setOpenReq] = useState(0),
    [unseen, setUnseen] = useState(0);
  const openSupport = useCallback(() => {
    setSystems(false);
    setOpenReq((n) => n + 1);
  }, []);
  useBackLayer(systems, () => setSystems(false));
  useEffect(() => enterCustomerMode(), []);
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const t = params.get("t"),
      q = params.get("q");
    // Sequential: a parallel call would return an empty session token and overwrite the new one.
    void (
      publicEntry
        ? enter({ data: { ...(t ? { t } : {}), ...(q ? { q } : {}) } })
        : Promise.resolve({ phone: null })
    )
      .then(async (r) => [r, await getVis()] as const)
      .then(([r, v]) => {
        if (active) {
          if (publicEntry && t && r.phone) {
            const url = new URL(window.location.href);
            url.searchParams.delete("t");
            url.searchParams.delete("q");
            window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
          }
          setHidden(v.hidden);
          setReady(r);
          if ("initialState" in r && r.initialState) setSystems(true);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [publicEntry, enter, getVis]);
  const toggle = (id: string, show: boolean) => {
    if (!editing) return;
    const next = toggleHidden({ hidden }, id, show).hidden;
    setHidden(next);
    setError("");
    pending.current = pending.current
      .then(async () => {
        try {
          await saveVis({ data: { pw, hidden: next } });
        } catch {
          setError("تعذر حفظ الإعدادات، حاول مجدداً");
          const v = await getVis();
          setHidden(v.hidden);
        }
      })
      .catch(() => setError("تعذر حفظ الإعدادات، تحقق من الاتصال"));
  };
  if (!ready)
    return (
      <p role="status" className="p-8 text-center text-sm text-muted-foreground">
        {failed ? "تعذر الفتح؛ تحقق من الاتصال" : "جارٍ الفتح..."}
      </p>
    );
  if (publicEntry && (!ready.phone || !ready.name))
    return (
      <form
        className="mx-auto mt-8 flex max-w-sm flex-col gap-4 p-5"
        onSubmit={(event) => { event.preventDefault(); entry.mutate(); }}
      >
        <h1 className="text-center text-xl font-bold">أهلاً بك في أكتس</h1>
        <CustomerQuestionVoice question={ready.phone ? "أدخل اسمك للمتابعة" : "أدخل اسمك ورقم جوالك للمتابعة"} />
        <p className="text-center text-sm text-muted-foreground">{ready.phone ? "أدخل اسمك للمتابعة" : "أدخل اسمك ورقم جوالك للمتابعة"}</p>
        <label htmlFor="customer-entry-name" className="text-sm font-medium">الاسم</label>
        <Input id="customer-entry-name" autoComplete="name" value={entryName}
          onChange={(event) => setEntryName(event.target.value)} required minLength={2} maxLength={120} />
        {!ready.phone && <>
        <label htmlFor="customer-entry-phone" className="text-sm font-medium">رقم الجوال</label>
        <Input id="customer-entry-phone" type="tel" inputMode="tel" autoComplete="tel"
          dir="ltr" placeholder="77xxxxxxx" value={entryPhone}
          onChange={(event) => setEntryPhone(event.target.value)} required maxLength={30} />
        </>}
        {entry.isError && <p role="alert" className="text-sm text-destructive">{entry.error instanceof Error ? entry.error.message : "تعذر الدخول، حاول مجدداً"}</p>}
        <Button type="submit" disabled={entry.isPending}>{entry.isPending ? "جارٍ الدخول..." : "دخول"}</Button>
      </form>
    );
  return (
    <PrintAccess.Provider value={false}>
    <div className="flex h-full min-h-0 flex-col">
      {publicEntry && (
        <SupportAlerts chatOpen={chatOpen} onOpen={openSupport} onCount={setUnseen} />
      )}
      {error && (
        <p role="alert" className="p-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="min-h-0 flex-1">
        <CustomerVisLayer editing={editing} hidden={hiddenSet} onToggle={toggle}>
          {systems || editing ? (
            <QuoteBuilder
              initialQuoteState={ready.initialState ?? undefined}
              customerHidden={hidden}
              customerEditing={editing}
              pw={pw}
              userMode
              customerMode
              presetPhone={ready.phone}
              presetName={ready.name ?? ""}
            />
          ) : (
            <CustomerStart
              canChat={publicEntry}
              openReq={openReq}
              unseen={unseen}
              onChatChange={setChatOpen}
              previewPw={publicEntry ? undefined : pw || undefined}
              onSystems={() => setSystems(true)}
            />
          )}
        </CustomerVisLayer>
      </div>
    </div>
    </PrintAccess.Provider>
  );
}
