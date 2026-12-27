import { useCloudLanguage } from "@/components/desk/CloudLanguage";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Headphones, ChevronRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import cloudIcon from "@/assets/desk/actes-cloud-black-wordmark.png.asset.json";
import solarHome from "@/assets/desk/actes-cloud-pearl.webp.asset.json";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { SupportChat } from "@/components/desk/CustomerSupportChat";
import { enterCustomer } from "@/lib/desk/customer-link.functions";
import { cloudState, cloudVerify, cloudRequestVerification } from "@/lib/desk/actes-cloud.functions";
import { cloudAccountEnter } from "@/lib/desk/cloud-email.functions";
import { cloudPhone } from "@/lib/desk/actes-cloud";
import { useBackLayer } from "@/lib/desk/use-back-layer";
import { lovable } from "@/integrations/lovable-client";

export function ActesCloudWelcome() {
  const { tr, direction, language } = useCloudLanguage();
  const navigate = useNavigate();
  const router = useRouter();
  const qc = useQueryClient();
  const [method, setMethod] = useState<"email" | "code">("email");
  const [step, setStep] = useState<"entry" | "code">("entry");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [opening, setOpening] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [help, setHelp] = useState(false);
  const [ready, setReady] = useState(false);
  const stateFn = useServerFn(cloudState),
    verifyFn = useServerFn(cloudVerify),
    requestFn = useServerFn(cloudRequestVerification),
    enterAccountFn = useServerFn(cloudAccountEnter),
    enter = useServerFn(enterCustomer);
  const account = lovable.auth.useSession();
  const accountId = account.data?.user.id;
  const state = useQuery({
    queryKey: ["cloud:state"],
    queryFn: () => stateFn(),
    meta: { private: true },
    gcTime: 0,
  });
  const error = (e: Error) => setMessage(e.message);
  const request = useMutation({
    mutationFn: () => requestFn({ data: { phone } }),
    onError: error,
    onSuccess: (r) => {
      setMessage(r.message);
      if (r.ready) {
        setStep("code");
        setCode("");
      }
    },
  });
  const verify = useMutation({
    mutationFn: () => verifyFn({ data: { code } }),
    onError: error,
    onSuccess: () => navigate({ to: "/cloud/home", replace: true }),
  });
  // A finished sign-in opens the account's Cloud session once; a failure is shown, never retried in a loop.
  const enterAccount = useMutation({
    mutationFn: () => enterAccountFn(),
    onError: error,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["cloud:state"] });
      await navigate({ to: "/cloud/home", replace: true });
    },
  });
  const entered = useRef<string | null>(null);
  const openAccount = enterAccount.mutate;
  useEffect(() => {
    if (!accountId || !state.data || state.data.signedIn || entered.current === accountId) return;
    entered.current = accountId;
    openAccount();
  }, [accountId, state.data, openAccount]);
  const openHelp = useMutation({
    mutationFn: () => enter({ data: {} }),
    onSuccess: () => setHelp(true),
    onError: error,
  });
  useBackLayer(help || step === "code", () => {
    setHelp(false);
    setStep("entry");
  });
  useEffect(() => {
    setReady(true);
    // A sign-in that did not complete returns here with its reason; it is read once and removed from the address.
    const query = new URLSearchParams(window.location.search);
    if (!query.get("error")) return;
    const reason = query.get("error_description");
    setMessage(
      query.get("error") === "access_denied"
        ? "هذا الحساب غير مسموح له بالدخول"
        : reason || "لم يكتمل تسجيل الدخول؛ حاول مجدداً",
    );
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  useEffect(() => {
    if (state.data?.signedIn && step === "entry") void navigate({ to: "/cloud/home", replace: true });
  }, [state.data?.signedIn, step, navigate]);
  const busy = request.isPending || verify.isPending || enterAccount.isPending;
  const byCode = method === "code";
  const locale = [language, "en"];
  // The app collects the email or the Google choice; the password or emailed code is entered on the secure sign-in page.
  const signIn = (choice: { loginMethod: "google" } | { loginMethod: "email"; loginHint: string }) => {
    setMessage("");
    setOpening(true);
    void lovable.auth
      .signIn({ callbackURL: "/cloud", errorCallbackURL: "/cloud", locale, ...choice })
      .then(({ error: failure }) => {
        setOpening(false);
        if (!failure) void router.invalidate();
        else if (failure.name !== "AbortError") setMessage(failure.message);
      });
  };
  return (
    <main
      dir={direction}
      className="actes-cloud cloud-auth"
      data-account-mode="login"
      data-testid={ready ? "cloud-ready" : "cloud-loading"}
    >
      <img src={solarHome.url} alt="" aria-hidden="true" width={1792} height={1008} fetchPriority="high" className="cloud-auth-home-background" />
      <header className="cloud-auth-top">
        <img src={cloudIcon.url} alt="ACTES Cloud" width={120} height={49} fetchPriority="high" />
        <Button asChild variant="ghost" size="icon" className="desk-app-back cloud-auth-back">
          <Link to="/" replace aria-label={tr("الرجوع إلى تطبيقات أكتس")}>
            <ArrowRight />
          </Link>
        </Button>
      </header>
      <div className="cloud-auth-layout">
        <section className="cloud-auth-intro" aria-label="ACTES Cloud">
          <img
            src={cloudIcon.url}
            alt={tr("أيقونة ACTES Cloud")}
            width={240}
            height={98}
            fetchPriority="high"
          />
          <h1>{tr("طاقة متصلة. حياة أذكى.")}</h1>
          <p>ACTES Cloud</p>
        </section>
        <section className="cloud-auth-card" aria-labelledby="cloud-login-heading">
          <div className="cloud-auth-title">
            {step === "code" && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={tr("العودة للدخول")}
                onClick={() => {
                  setStep("entry");
                  setMessage("");
                }}
              >
                <ChevronRight className="size-5" />
              </Button>
            )}
            <h2 id="cloud-login-heading">{tr("تسجيل الدخول")}</h2>
          </div>
          {step === "entry" && (
            <div role="tablist" aria-label={tr("طريقة تسجيل الدخول")} className="cloud-auth-method">
              {[
                { id: "email" as const, text: tr("الحساب") },
                { id: "code" as const, text: tr("رمز التحقق") },
              ].map((m) => (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={method === m.id}
                  onClick={() => {
                    setMethod(m.id);
                    setMessage("");
                  }}
                >
                  {m.text}
                </button>
              ))}
            </div>
          )}
          {!byCode && step === "entry" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                signIn({ loginMethod: "email", loginHint: email.trim() });
              }}
            >
              <label htmlFor="cloud-email">{tr("البريد الإلكتروني")}</label>
              <Input
                id="cloud-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                placeholder="name@example.com"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Button type="submit" className="cloud-auth-submit" disabled={enterAccount.isPending}>
                {opening || enterAccount.isPending ? tr("جارٍ المتابعة…") : tr("متابعة بالبريد الإلكتروني")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="cloud-auth-google"
                disabled={enterAccount.isPending}
                onClick={() => signIn({ loginMethod: "google" })}
              >
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width={18} height={18}>
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                {tr("المتابعة باستخدام Google")}
              </Button>
              {message && (
                <p className="cloud-form-message" role="alert">
                  {tr(message)}
                </p>
              )}
              <p className="cloud-auth-note">
                <ShieldCheck className="size-4" />{" "}
                {tr("اكتب بريدك ثم تابع: إن كان لك حساب تُدخل كلمة المرور في الخطوة التالية، وإن لم يكن يُنشأ حسابك الجديد بالبريد نفسه.")}
              </p>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setMessage("");
                if (step === "code") {
                  verify.mutate();
                  return;
                }
                if (!cloudPhone(phone)) {
                  setMessage(tr("رقم غير صحيح: اكتب رقم الجوال اليمني أو أضف +967."));
                  return;
                }
                request.mutate();
              }}
            >
              {step === "entry" && (
                <>
                  <label className="sr-only" htmlFor="cloud-phone">
                    {tr("رقم الجوال")}
                  </label>
                  <div className="cloud-auth-phone">
                    <span dir="ltr">+967</span>
                    <Input
                      id="cloud-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      dir="ltr"
                      placeholder={tr("رقم الجوال")}
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}
              {step === "code" && (
                <>
                  <p className="cloud-auth-note">
                    {tr("أدخل الرمز المرسل إلى")}
                    <b dir="ltr">{phone}</b>
                  </p>
                  <Input
                    aria-label={tr("رمز التحقق")}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder={tr("رمز التحقق من 6 أرقام")}
                    value={code}
                    maxLength={6}
                    dir="ltr"
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    required
                    pattern="[0-9]{6}"
                  />
                </>
              )}
              <Button type="submit" className="cloud-auth-submit" disabled={busy}>
                {busy ? tr("جارٍ المتابعة…") : step === "code" ? tr("تحقق من الرمز") : tr("إرسال رمز التحقق")}
              </Button>
              {message && (
                <p className="cloud-form-message" role="alert">
                  {tr(message)}
                </p>
              )}
            </form>
          )}
          {byCode && step === "entry" && (
            <p className="cloud-auth-note">
              <ShieldCheck className="size-4" />{" "}
              {tr("الدخول برمز التحقق للأرقام المرتبطة بمحطات أكتس. لإضافة محطات أو مشاركتها أنشئ حساباً بالبريد الإلكتروني.")}
            </p>
          )}
          <Button
            type="button"
            variant="ghost"
            className="cloud-auth-help"
            disabled={openHelp.isPending}
            onClick={() => openHelp.mutate()}
          >
            <Headphones className="size-4" /> {tr("مساعدة في الدخول")}
          </Button>
        </section>
      </div>
      <footer className="cloud-auth-footer">{tr("ACTES Cloud · أكتس لأنظمة الطاقة")}</footer>
      {help && (
        <ClientOnly>
          <div className="text-foreground">
            <SupportChat canChat onClose={() => setHelp(false)} />
          </div>
        </ClientOnly>
      )}
    </main>
  );
}
