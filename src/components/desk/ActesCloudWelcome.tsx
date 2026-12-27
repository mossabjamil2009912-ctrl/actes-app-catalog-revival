import { useCloudLanguage } from "@/components/desk/CloudLanguage";
import { useEffect, useState } from "react";
import { ArrowRight, Headphones, ChevronRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import cloudIcon from "@/assets/desk/actes-cloud-black-wordmark.png.asset.json";
import solarHome from "@/assets/desk/actes-cloud-pearl.webp.asset.json";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly, Link, useNavigate } from "@tanstack/react-router";
import { SupportChat } from "@/components/desk/CustomerSupportChat";
import { enterCustomer } from "@/lib/desk/customer-link.functions";
import { cloudState, cloudVerify, cloudRequestVerification } from "@/lib/desk/actes-cloud.functions";
import { cloudEmailLogin, cloudEmailRegister } from "@/lib/desk/cloud-email.functions";
import { CLOUD_PASSWORD_MAX, CLOUD_PASSWORD_MIN } from "@/lib/desk/cloud-email";
import { cloudPhone } from "@/lib/desk/actes-cloud";
import { useBackLayer } from "@/lib/desk/use-back-layer";

export function ActesCloudWelcome() {
  const { tr, direction } = useCloudLanguage();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [method, setMethod] = useState<"email" | "code">("email");
  const [step, setStep] = useState<"entry" | "code">("entry");
  const [phone, setPhone] = useState("");
  const [accountMode, setAccountMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [help, setHelp] = useState(false);
  const [ready, setReady] = useState(false);
  const stateFn = useServerFn(cloudState),
    verifyFn = useServerFn(cloudVerify),
    requestFn = useServerFn(cloudRequestVerification),
    loginFn = useServerFn(cloudEmailLogin),
    registerFn = useServerFn(cloudEmailRegister),
    enter = useServerFn(enterCustomer);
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
  // The password is checked on the server; this page only opens the account once it matched.
  const enterAccount = useMutation({
    mutationFn: () =>
      accountMode === "register"
        ? registerFn({ data: { name, email, password } })
        : loginFn({ data: { email, password } }),
    onError: error,
    onSuccess: async () => {
      setPassword("");
      setConfirm("");
      await qc.invalidateQueries({ queryKey: ["cloud:state"] });
      await navigate({ to: "/cloud/home", replace: true });
    },
  });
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
  const registering = accountMode === "register";
  return (
    <main
      dir={direction}
      className="actes-cloud cloud-auth"
      data-account-mode={!byCode && registering ? "register" : "login"}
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
            <h2 id="cloud-login-heading">
              {!byCode && registering ? tr("إنشاء حساب") : tr("تسجيل الدخول")}
            </h2>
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
                setMessage("");
                if (registering && password !== confirm) {
                  setMessage("كلمتا المرور غير متطابقتين");
                  return;
                }
                enterAccount.mutate();
              }}
            >
              {registering && (
                <>
                  <label htmlFor="cloud-name">{tr("الاسم")}</label>
                  <Input
                    id="cloud-name"
                    autoComplete="name"
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </>
              )}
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
              <label htmlFor="cloud-password">{tr("كلمة المرور")}</label>
              <Input
                id="cloud-password"
                type="password"
                autoComplete={registering ? "new-password" : "current-password"}
                dir="ltr"
                minLength={registering ? CLOUD_PASSWORD_MIN : 1}
                maxLength={CLOUD_PASSWORD_MAX}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {registering && (
                <>
                  <label htmlFor="cloud-password-confirm">{tr("تأكيد كلمة المرور")}</label>
                  <Input
                    id="cloud-password-confirm"
                    type="password"
                    autoComplete="new-password"
                    dir="ltr"
                    minLength={CLOUD_PASSWORD_MIN}
                    maxLength={CLOUD_PASSWORD_MAX}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                  />
                </>
              )}
              <Button type="submit" className="cloud-auth-submit" disabled={enterAccount.isPending}>
                {enterAccount.isPending
                  ? tr("جارٍ المتابعة…")
                  : registering
                    ? tr("إنشاء حساب")
                    : tr("تسجيل الدخول")}
              </Button>
              {message && (
                <p className="cloud-form-message" role="alert">
                  {tr(message)}
                </p>
              )}
              <p className="cloud-auth-signup">
                {registering ? tr("لديك حساب؟") : tr("ليس لديك حساب؟")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAccountMode(registering ? "login" : "register");
                    setMessage("");
                    setPassword("");
                    setConfirm("");
                  }}
                >
                  {registering ? tr("تسجيل الدخول") : tr("إنشاء حساب جديد")}
                </button>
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
