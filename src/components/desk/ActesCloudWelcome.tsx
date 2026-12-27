import { useCloudLanguage, CloudLanguageSwitch } from "@/components/desk/CloudLanguage";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Headphones, ChevronRight, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import cloudIcon from "@/assets/desk/actes-cloud-black-wordmark.png.asset.json";
import solarHome from "@/assets/desk/actes-cloud-pearl.webp.asset.json";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly, useNavigate } from "@tanstack/react-router";
import { SupportChat } from "@/components/desk/CustomerSupportChat";
import { enterCustomer } from "@/lib/desk/customer-link.functions";
import { cloudState, cloudVerify, cloudRequestVerification } from "@/lib/desk/actes-cloud.functions";
import { cloudEmailLogin, cloudEmailRegister, cloudEmailReset } from "@/lib/desk/cloud-email.functions";
import { cloudEmail, cloudPhone } from "@/lib/desk/actes-cloud";
import { useBackLayer } from "@/lib/desk/use-back-layer";

type Mode = "login" | "register" | "reset";
export function ActesCloudWelcome() {
  const { tr, direction } = useCloudLanguage();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [method, setMethod] = useState<"email" | "code">("email");
  const [step, setStep] = useState<"entry" | "code" | "sent">("entry");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [accountType, setAccountType] = useState<"owner" | "installer">("owner");
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [help, setHelp] = useState(false);
  const [ready, setReady] = useState(false);
  const stateFn = useServerFn(cloudState),
    verifyFn = useServerFn(cloudVerify),
    requestFn = useServerFn(cloudRequestVerification),
    loginFn = useServerFn(cloudEmailLogin),
    registerFn = useServerFn(cloudEmailRegister),
    resetFn = useServerFn(cloudEmailReset),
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
  const login = useMutation({
    mutationFn: () => loginFn({ data: { email, password } }),
    onError: error,
    onSuccess: () => navigate({ to: "/cloud/home", replace: true }),
  });
  const verify = useMutation({
    mutationFn: () => verifyFn({ data: { code } }),
    onError: error,
    onSuccess: () => navigate({ to: "/cloud/home", replace: true }),
  });
  const register = useMutation({
    mutationFn: () =>
      registerFn({ data: { email, password, username, displayName, accountType } }),
    onError: error,
    onSuccess: () => {
      setPassword("");
      setConfirm("");
      setStep("sent");
    },
  });
  const reset = useMutation({
    mutationFn: () => resetFn({ data: { email } }),
    onError: error,
    onSuccess: () => setStep("sent"),
  });
  const openHelp = useMutation({
    mutationFn: () => enter({ data: {} }),
    onSuccess: () => setHelp(true),
    onError: error,
  });
  useBackLayer(help || mode !== "login", () => {
    setHelp(false);
    changeMode("login");
  });
  useEffect(() => {
    setReady(true);
    // The confirmation link returns here; its one-time values are read once and removed from the address.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (!hash.size) return;
    if (hash.get("type") === "recovery" && hash.get("access_token")) {
      window.location.replace(`/cloud/reset${window.location.hash}`);
      return;
    }
    if (hash.get("error") || hash.get("error_code"))
      setMessage("انتهت صلاحية الرابط أو استُخدم من قبل؛ اطلب رابطاً جديداً");
    else if (hash.get("access_token")) setNotice("تم تأكيد بريدك. سجّل الدخول الآن.");
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  useEffect(() => {
    if (state.data?.signedIn && mode === "login" && step === "entry")
      void navigate({ to: "/cloud/home", replace: true });
  }, [state.data?.signedIn, mode, step, navigate]);
  function changeMode(next: Mode) {
    setMode(next);
    setStep("entry");
    setPassword("");
    setConfirm("");
    setCode("");
    setMessage("");
    setNotice("");
  }
  const busy =
    request.isPending || login.isPending || verify.isPending || register.isPending || reset.isPending;
  const byCode = mode === "login" && method === "code";
  const title =
    mode === "register"
      ? tr("إنشاء حساب")
      : mode === "reset"
        ? tr("استعادة كلمة المرور")
        : tr("تسجيل الدخول");
  return (
    <main
      dir={direction}
      className="actes-cloud cloud-auth"
      data-account-mode={mode}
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
            {mode !== "login" && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={tr("العودة للدخول")}
                onClick={() => changeMode("login")}
              >
                <ChevronRight className="size-5" />
              </Button>
            )}
            <h2 id="cloud-login-heading">{title}</h2>
          </div>
          {mode === "login" && step === "entry" && (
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
          {notice && (
            <p className="cloud-auth-note" role="status">
              <MailCheck className="size-4" /> {tr(notice)}
            </p>
          )}
          {step === "sent" ? (
            <div className="grid gap-4">
              <p className="cloud-auth-note" role="status">
                <MailCheck className="size-4" />{" "}
                {mode === "register"
                  ? tr("أرسلنا رابط التأكيد إلى بريدك. افتح الرابط ثم سجّل الدخول. إن كان البريد مسجلاً من قبل فاستخدم استعادة كلمة المرور.")
                  : tr("إن كان هذا البريد مسجلاً فستصله رسالة فيها رابط لتعيين كلمة مرور جديدة.")}
              </p>
              <b dir="ltr" className="text-sm">
                {email}
              </b>
              <Button type="button" className="cloud-auth-submit" onClick={() => changeMode("login")}>
                {tr("العودة للدخول")}
              </Button>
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
                if (byCode) {
                  if (!cloudPhone(phone)) {
                    setMessage(tr("رقم غير صحيح: اكتب رقم الجوال اليمني أو أضف +967."));
                    return;
                  }
                  request.mutate();
                  return;
                }
                if (!cloudEmail(email)) {
                  setMessage(tr("البريد الإلكتروني غير صحيح"));
                  return;
                }
                if (mode === "reset") {
                  reset.mutate();
                  return;
                }
                if (mode === "login") {
                  login.mutate();
                  return;
                }
                if (password !== confirm) {
                  setMessage(tr("كلمتا المرور غير متطابقتين"));
                  return;
                }
                register.mutate();
              }}
            >
              {step === "entry" && mode === "register" && (
                <>
                  <label htmlFor="cloud-account-type">{tr("نوع الحساب")}</label>
                  <select
                    id="cloud-account-type"
                    value={accountType}
                    onChange={(e) =>
                      setAccountType(e.target.value === "installer" ? "installer" : "owner")
                    }
                  >
                    <option value="owner">{tr("مالك محطة")}</option>
                    <option value="installer">{tr("مهندس / فني")}</option>
                  </select>
                  <Input
                    aria-label={tr("اسم المستخدم")}
                    placeholder={tr("اسم المستخدم")}
                    required
                    minLength={2}
                    maxLength={50}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                  <Input
                    aria-label={tr("الاسم الظاهر")}
                    placeholder={tr("الاسم الظاهر")}
                    required
                    minLength={2}
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </>
              )}
              {step === "entry" && byCode && (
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
              {step === "entry" && !byCode && (
                <Input
                  aria-label={tr("البريد الإلكتروني")}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  dir="ltr"
                  placeholder={tr("البريد الإلكتروني")}
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              )}
              {step === "entry" && !byCode && mode !== "reset" && (
                <>
                  <label className="sr-only" htmlFor="cloud-password">
                    {tr("كلمة المرور")}
                  </label>
                  <div className="cloud-password-wrap">
                    <Input
                      id="cloud-password"
                      type={show ? "text" : "password"}
                      autoComplete={mode === "register" ? "new-password" : "current-password"}
                      placeholder={tr("كلمة المرور")}
                      minLength={mode === "register" ? 8 : 1}
                      maxLength={mode === "register" ? 72 : 128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <Button
                      variant="ghost"
                      type="button"
                      size="icon"
                      aria-label={show ? tr("إخفاء كلمة المرور") : tr("إظهار كلمة المرور")}
                      onClick={() => setShow(!show)}
                    >
                      {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                  </div>
                </>
              )}
              {step === "entry" && mode === "register" && (
                <Input
                  aria-label={tr("تأكيد كلمة المرور")}
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder={tr("تأكيد كلمة المرور")}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                />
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
              {mode === "login" && step === "entry" && method === "email" && (
                <button
                  className="cloud-auth-forgot"
                  type="button"
                  onClick={() => changeMode("reset")}
                >
                  {tr("نسيت كلمة المرور؟")}
                </button>
              )}
              <Button type="submit" className="cloud-auth-submit" disabled={busy}>
                {busy
                  ? tr("جارٍ المتابعة…")
                  : step === "code"
                    ? tr("تحقق من الرمز")
                    : byCode
                      ? tr("إرسال رمز التحقق")
                      : mode === "register"
                        ? tr("إنشاء الحساب")
                        : mode === "reset"
                          ? tr("إرسال رابط الاستعادة")
                          : tr("تسجيل الدخول")}
              </Button>
              {message && (
                <p className="cloud-form-message" role="alert">
                  {tr(message)}
                </p>
              )}
            </form>
          )}
          {mode === "register" && step === "entry" && (
            <p className="cloud-auth-note">
              <ShieldCheck className="size-4" />{" "}
              {tr("ستصلك رسالة على بريدك لتأكيد الحساب. بعد التأكيد تظهر لك كل محطة مرتبطة ببريدك أو مشارَكة معه.")}
            </p>
          )}
          {byCode && step === "entry" && (
            <p className="cloud-auth-note">
              <ShieldCheck className="size-4" />{" "}
              {tr("الدخول برمز التحقق للأرقام المرتبطة بمحطات أكتس. لإضافة محطات أو مشاركتها أنشئ حساباً بالبريد الإلكتروني.")}
            </p>
          )}
          {mode === "login" && (
            <p className="cloud-auth-signup">
              {tr("ليس لديك حساب؟")}{" "}
              <button type="button" onClick={() => changeMode("register")}>
                {tr("إنشاء حساب جديد")}
              </button>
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
