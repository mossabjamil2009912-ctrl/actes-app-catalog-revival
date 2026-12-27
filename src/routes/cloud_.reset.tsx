import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudLanguageSwitch, useCloudLanguage } from "@/components/desk/CloudLanguage";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import { cloudEmailNewPassword } from "@/lib/desk/cloud-email.functions";
import cloudIcon from "@/assets/desk/actes-cloud-black-wordmark.png.asset.json";
import solarHome from "@/assets/desk/actes-cloud-pearl.webp.asset.json";

export const Route = createFileRoute("/cloud_/reset")({
  head: () => ({
    meta: [
      { title: "ACTES Cloud — كلمة مرور جديدة" },
      { name: "description", content: "تعيين كلمة مرور جديدة لحساب ACTES Cloud." },
      { property: "og:title", content: "ACTES Cloud" },
      { property: "og:description", content: "تعيين كلمة مرور جديدة لحسابك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: CloudReset,
});

type LinkToken = { token?: string; tokenHash?: string };
function CloudReset() {
  const { tr, direction } = useCloudLanguage();
  const save = useServerFn(cloudEmailNewPassword);
  // null: still reading the link; {}: the link carries nothing usable.
  const [link, setLink] = useState<LinkToken | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    // The one-time values are read once, then removed from the address so they are not kept or shared.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    const token = hash.get("access_token") ?? undefined,
      tokenHash = query.get("token_hash") ?? undefined;
    setLink(token ? { token } : tokenHash ? { tokenHash } : {});
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const mutation = useMutation({
    mutationFn: () => save({ data: { ...link, password } }),
    onError: (e: Error) => setMessage(e.message),
  });
  const usable = Boolean(link?.token || link?.tokenHash);
  return (
    <main dir={direction} className="actes-cloud cloud-auth" data-testid={link ? "cloud-ready" : "cloud-loading"}>
      <img src={solarHome.url} alt="" aria-hidden="true" width={1792} height={1008} fetchPriority="high" className="cloud-auth-home-background" />
      <header className="cloud-auth-top">
        <img src={cloudIcon.url} alt="ACTES Cloud" width={120} height={49} fetchPriority="high" />
        <CloudLanguageSwitch />
      </header>
      <div className="cloud-auth-layout">
        <section className="cloud-auth-card" aria-labelledby="cloud-reset-heading">
          <div className="cloud-auth-title">
            <h2 id="cloud-reset-heading">{tr("كلمة مرور جديدة")}</h2>
          </div>
          {mutation.isSuccess ? (
            <div className="grid gap-4">
              <p className="cloud-auth-note" role="status">
                {tr("تم حفظ كلمة المرور الجديدة. سجّل الدخول بها الآن.")}
              </p>
              <Button asChild className="cloud-auth-submit">
                <Link to="/cloud" replace>
                  {tr("تسجيل الدخول")}
                </Link>
              </Button>
            </div>
          ) : link && !usable ? (
            <div className="grid gap-4">
              <p className="cloud-form-message" role="alert">
                {tr("انتهت صلاحية الرابط أو استُخدم من قبل؛ اطلب رابطاً جديداً")}
              </p>
              <Button asChild variant="outline">
                <Link to="/cloud" replace>
                  {tr("العودة للدخول")}
                </Link>
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setMessage("");
                if (password !== confirm) {
                  setMessage("كلمتا المرور غير متطابقتين");
                  return;
                }
                mutation.mutate();
              }}
            >
              <Input
                aria-label={tr("كلمة المرور الجديدة")}
                type="password"
                autoComplete="new-password"
                placeholder={tr("كلمة المرور الجديدة")}
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Input
                aria-label={tr("تأكيد كلمة المرور")}
                type="password"
                autoComplete="new-password"
                placeholder={tr("تأكيد كلمة المرور")}
                minLength={8}
                maxLength={72}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
              <Button type="submit" className="cloud-auth-submit" disabled={!usable || mutation.isPending}>
                {mutation.isPending ? tr("جارٍ المتابعة…") : tr("حفظ كلمة المرور")}
              </Button>
              {message && (
                <p className="cloud-form-message" role="alert">
                  {tr(message)}
                </p>
              )}
            </form>
          )}
        </section>
      </div>
      <footer className="cloud-auth-footer">{tr("ACTES Cloud · أكتس لأنظمة الطاقة")}</footer>
    </main>
  );
}
