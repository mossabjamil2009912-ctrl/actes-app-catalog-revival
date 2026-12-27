import { useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Link2, ArrowUpLeft, X, Info, Trash2 } from "lucide-react";
import { useLocale } from "./Locale";
import { platforms, type PlatformId } from "@/lib/social/platforms";
import { PlatformIcon } from "./PlatformIcon";
import { CompactPager } from "./CompactPager";
import { addAccount, removeAccount } from "@/lib/social/workspace.functions";
import type { Workspace } from "@/lib/social/workspace";
export function AccountsPage({ data }: { data: Workspace }) {
  const hydrated = useHydrated();
  const { t } = useLocale();
  const [platform, setPlatform] = useState<PlatformId>("facebook");
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [links, setLinks] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [accountPage, setAccountPage] = useState(0);
  const query = useQueryClient();
  const add = useMutation({ mutationFn: useServerFn(addAccount) });
  const remove = useMutation({ mutationFn: useServerFn(removeAccount) });
  const admin = data.roles.includes("admin");
  return (
    <>
      <div className="page-heading" data-testid="accounts" data-ready={hydrated}>
        <div className="eyebrow">
          <span />
          SOCIAL ACCOUNTS
        </div>
        <div className="heading-row">
          <div>
            <h1>
              {t("كل حساباتك، في مكان واحد", "All your accounts. One place.")}
              <span className="heading-dot">.</span>
            </h1>
            <p>
              {t(
                "أضف وجهات الشركة، ثم أكمل تفويض النشر الرسمي لكل منصة.",
                "Add company destinations, then complete each platform’s authorization.",
              )}
            </p>
          </div>
          <button className="button primary" disabled={!admin} onClick={() => setOpen(true)}>
            <Plus size={17} />
            {t("إضافة حساب", "Add account")}
          </button>
        </div>
      </div>
      <div className="notice-card">
        <Info size={18} />
        <p>
          {t(
            "إضافة اسم الحساب ليست ربطًا. لا تتغير حالته إلى متصل إلا بعد اختبار تفويض النشر الفعلي.",
            "Adding an account name is not connecting it. It is connected only after publishing authorization is verified.",
          )}
        </p>
      </div>
      <div className="accounts-grid">
        {platforms.slice(page, page + 1).map((p) => (
          <section className="panel account-card" key={p.id}>
            <div className="account-card-heading">
              <PlatformIcon id={p.id} size={28} />
              <h2>{p.name}</h2>
              <span className={`badge ${p.mode === "manual" ? "amber" : ""}`}>
                {p.mode === "manual" ? t("يدوي", "Manual") : t("يحتاج ربطًا", "Setup needed")}
              </span>
            </div>
            <p>{t(p.needs, p.enNote + " · Official authorization required before publishing.")}</p>
            <form
              className="quick-link"
              onSubmit={async (e) => {
                e.preventDefault();
                const destination = links[p.id] ?? "";
                try {
                  const url = new URL(destination);
                  if (!["https:", "http:"].includes(url.protocol)) throw new Error();
                  await add.mutateAsync({
                    data: { platform: p.id, name: `ACTES · ${p.name}`, destination: url.href },
                  });
                  setLinks((v) => ({ ...v, [p.id]: "" }));
                  await query.invalidateQueries({ queryKey: ["workspace"] });
                  setNote(
                    t(
                      "حُفظ الرابط؛ تفويض النشر خطوة منفصلة.",
                      "Link saved. Publishing authorization is a separate step.",
                    ),
                  );
                } catch {
                  setNote(
                    t(
                      "تعذر حفظ الرابط. أدخل رابطًا صالحًا وتحقق من صلاحياتك.",
                      "Could not save. Enter a valid link and check your permissions.",
                    ),
                  );
                }
              }}
            >
              <label>
                {t("رابط حساب", "Account link")} {p.name}
                <input
                  type="url"
                  dir="ltr"
                  placeholder="https://"
                  value={links[p.id] ?? ""}
                  onChange={(e) => setLinks((v) => ({ ...v, [p.id]: e.target.value }))}
                  disabled={!admin}
                />
              </label>
              <button
                className="button secondary"
                disabled={!admin || !links[p.id]?.trim() || add.isPending}
                type="submit"
              >
                {t("حفظ الرابط", "Save link")}
              </button>
            </form>
            <div className="saved-accounts">
              {data.accounts
                .filter((a) => a.platform === p.id)
                .slice(accountPage, accountPage + 1)
                .map((a) => (
                  <div key={a.id}>
                    <div>
                      <strong>{a.name}</strong>
                      <small>{a.destination || t("لم تُحدد الوجهة", "Destination not set")}</small>
                    </div>
                    <span className="badge">
                      {a.status === "manual"
                        ? t("يدوي", "Manual")
                        : t("بانتظار التفويض", "Authorization pending")}
                    </span>
                    {admin && (
                      <button
                        className="icon-button"
                        aria-label={`${t("حذف الوجهة", "Delete destination")} ${a.name}`}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              t(
                                "حذف هذه الوجهة؟ لا يحذف حسابك من المنصة.",
                                "Remove this destination? This does not delete your social account.",
                              ),
                            )
                          )
                            return;
                          try {
                            await remove.mutateAsync({ data: { id: a.id } });
                            await query.invalidateQueries({ queryKey: ["workspace"] });
                          } catch {
                            setNote(t("تعذر حذف الوجهة.", "Could not remove destination."));
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              {data.accounts.filter((a) => a.platform === p.id).length > 1 && <CompactPager page={accountPage} count={data.accounts.filter((a) => a.platform === p.id).length} onChange={setAccountPage} />}
            </div>
            <button
              className="text-button"
              disabled={!admin}
              onClick={() => {
                setPlatform(p.id);
                setOpen(true);
              }}
            >
              <Plus size={14} />
              {t("إضافة وجهة", "Add destination")}
              <ArrowUpLeft size={13} />
            </button>
          </section>
        ))}
      </div>
      <CompactPager page={page} count={platforms.length} onChange={(value) => { setPage(value); setAccountPage(0); }} />
      {note && (
        <div role="status" className="notice-card">
          {note}
        </div>
      )}
      {open && (
        <div className="modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t("إضافة وجهة نشر", "Add publishing destination")}
            className="modal"
          >
            <button
              className="modal-close icon-button"
              aria-label={t("إغلاق", "Close")}
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </button>
            <h2>{t("إضافة وجهة نشر", "Add publishing destination")}</h2>
            <label>
              {t("المنصة", "Platform")}
              <select
                value={platform}
                onChange={(e) => {
                  const found = platforms.find((p) => p.id === e.target.value);
                  if (found) setPlatform(found.id);
                }}
              >
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("اسم الحساب أو القناة", "Account or channel name")}
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              {platform === "telegram"
                ? t("معرف قناة Telegram", "Telegram channel ID")
                : t("رابط أو معرف الوجهة", "Destination link or ID")}
              <input
                dir="ltr"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </label>
            <p>
              {t(
                "لا تدخل أي مفاتيح أو رموز وصول هنا. يتم الربط السري من البطاقات الآمنة في Lovable.",
                "Do not enter keys or access tokens here. Connect securely through Lovable’s secure cards.",
              )}
            </p>
            <button
              className="button primary"
              disabled={!name.trim() || add.isPending}
              onClick={async () => {
                try {
                  await add.mutateAsync({ data: { platform, name, destination } });
                  await query.invalidateQueries({ queryKey: ["workspace"] });
                  setOpen(false);
                  setName("");
                  setDestination("");
                  setNote(
                    t(
                      "حُفظت الوجهة؛ لم يتم تفويض النشر بعد.",
                      "Destination saved. Publishing is not authorized yet.",
                    ),
                  );
                } catch (error) {
                  setNote(error instanceof Error ? error.message : "Could not save.");
                }
              }}
            >
              <Link2 size={16} />
              {t("حفظ الوجهة", "Save destination")}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
