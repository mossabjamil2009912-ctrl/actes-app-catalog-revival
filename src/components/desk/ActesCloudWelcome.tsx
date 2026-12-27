import { useCloudLanguage, CloudLanguageSwitch } from "@/components/desk/CloudLanguage";
import { useEffect, useRef, useState } from "react";
import { Headphones, ChevronRight, ShieldCheck } from "lucide-react";
import { SignInButton, SignUpButton } from "@lovable.dev/lovable-auth-js";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import cloudIcon from "@/assets/desk/actes-cloud-black-wordmark.png.asset.json";
import solarHome from "@/assets/desk/actes-cloud-pearl.webp.asset.json";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly, useNavigate, useRouter } from "@tanstack/react-router";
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
  const refresh = () => {
    void router.invalidate();
  };
  const failed = (e: { message: string }) => setMessage(e.message);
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
        <CloudLanguageSwitch />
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
            <div className="grid gap-4">
              <SignInButton
                client={lovable.auth}
                callbackURL="/cloud"
                errorCallbackURL="/cloud"
                locale={locale}
                onSignedIn={refresh}
                onError={failed}
              >
                <Button type="button" className="cloud-auth-submit" disabled={enterAccount.isPending}>
                  {enterAccount.isPending ? tr("جارٍ المتابعة…") : tr("تسجيل الدخول")}
                </Button>
              </SignInButton>
              {message && (
                <p className="cloud-form-message" role="alert">
                  {tr(message)}
                </p>
              )}
              <p className="cloud-auth-note">
                <ShieldCheck className="size-4" />{" "}
                {tr("ادخل ببريدك وكلمة المرور، أو برمز يصل إلى بريدك، أو بحساب Google. استعادة كلمة المرور من صفحة الدخول نفسها.")}
              </p>
              <p className="cloud-auth-signup">
                {tr("ليس لديك حساب؟")}{" "}
                <SignUpButton
                  client={lovable.auth}
                  callbackURL="/cloud"
                  errorCallbackURL="/cloud"
                  locale={locale}
                  onSignedIn={refresh}
                  onError={failed}
                >
                  <button type="button">{tr("إنشاء حساب جديد")}</button>
                </SignUpButton>
              </p>
            </div>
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
