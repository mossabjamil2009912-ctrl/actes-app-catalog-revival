import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import * as Dialog from "@radix-ui/react-dialog";
import { LockKeyhole, X } from "lucide-react";
import { loginPublisher } from "@/lib/social/publisher.functions";
import { useLocale } from "./Locale";
export function PublisherLogin({ open, onOpenChange, onSignedIn }: { open: boolean; onOpenChange: (open: boolean) => void; onSignedIn?: () => Promise<void> }) {
  const { t, locale } = useLocale();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const query = useQueryClient();
  const login = useMutation({ mutationFn: useServerFn(loginPublisher) });
  return <Dialog.Root open={open} onOpenChange={(value) => { setPassword(""); setError(""); onOpenChange(value); }}>
    <Dialog.Portal><Dialog.Overlay className="modal-backdrop" />
      <Dialog.Content className="modal publisher-login" dir={locale === "ar" ? "rtl" : "ltr"}>
        <Dialog.Close className="modal-close icon-button" aria-label={t("إغلاق", "Close")}><X size={18} /></Dialog.Close>
        <LockKeyhole size={24} />
        <Dialog.Title>{t("دخول فريق النشر", "Publisher sign in")}</Dialog.Title>
        <Dialog.Description>{t("أدخل كلمة السر لتجهيز المنشورات ونشرها.", "Enter the password to prepare and publish posts.")}</Dialog.Description>
        <form onSubmit={async (event) => {
          event.preventDefault(); setError("");
          try {
            const result = await login.mutateAsync({ data: { password } });
            setPassword("");
            if (!result.ok) { setError(locale === "ar" ? result.message : "Sign in failed. Check the password or try again later."); return; }
            query.clear();
            await router.invalidate();
            await onSignedIn?.();
            onOpenChange(false);
          } catch { setPassword(""); setError(t("تعذر تسجيل الدخول. حاول مجددًا.", "Sign in failed. Try again.")); }
        }}>
          <label>{t("كلمة السر", "Password")}<input type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="button primary" disabled={login.isPending}>{login.isPending ? t("جارٍ الدخول…", "Signing in…") : t("دخول", "Enter")}</button>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
