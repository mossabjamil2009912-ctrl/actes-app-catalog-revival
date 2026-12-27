import { useCloudLanguage, CloudLanguageChoice } from "@/components/desk/CloudLanguage";
import { CLOUD_NAV, cloudNavActive, cloudNeedsStation, cloudPart } from "@/lib/desk/cloud-nav";
import { useState } from "react";
import { SignOutButton } from "@lovable.dev/lovable-auth-js";
import { lovable } from "@/integrations/lovable-client";
import { ClientOnly, getRouteApi, Link } from "@tanstack/react-router";
import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
  queryOptions,
} from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Headphones,
  LogOut,
  Send,
  FileText,
  PanelsTopLeft,
  Cpu,
  Bell,
  UserRound,
  ChevronLeft,
  Settings,
  LayoutGrid,
  Plus,
  Share2,
} from "lucide-react";
import {
  cloudHome,
  cloudLogout,
  cloudSupportList,
  cloudSupportSend,
} from "@/lib/desk/actes-cloud.functions";
import { CloudPlantList } from "@/components/desk/CloudPlantList";
import { CloudAddStation, CloudPhoneLink, CloudShare } from "@/components/desk/CloudStationTools";
import { StationView } from "@/components/desk/monitoring/station/StationView";
import { StationDisplay } from "@/components/desk/monitoring/station/StationDisplay";
import { stationBrand } from "@/lib/desk/telemetry/types";
import { Button } from "@/components/desk/ui/button";
import { AssistantBubble } from "@/components/desk/AssistantBubble";
import { SupportChatWindow } from "@/components/desk/SupportChatWindow";
import icon from "@/assets/desk/actes-flow-wordmark.png.asset.json";

export const cloudHomeOptions = () =>
  queryOptions({
    queryKey: ["cloud:home"],
    queryFn: () => cloudHome(),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    meta: { private: true },
  });
const route = getRouteApi("/cloud_/home");
export function ActesCloudDashboard() {
  const { tr, language, direction } = useCloudLanguage();
  const { data } = useSuspenseQuery(cloudHomeOptions());
  const { station, section } = route.useSearch();
  const navigate = route.useNavigate();
  const qc = useQueryClient();
  const current = data.systems.find((s) => s.id === station) ?? data.systems[0];
  const part = cloudPart(section, station);
  const active = cloudNavActive(part);
  const logout = useServerFn(cloudLogout);
  const end = useMutation({
    mutationFn: () => logout(),
    onSuccess: async () => {
      await qc.cancelQueries();
      qc.clear();
      await navigate({ to: "/cloud", replace: true });
    },
  });
  return (
    <main dir={direction} className="cloud-dashboard min-h-dvh bg-background text-foreground">
      <header className="cloud-dashboard-header">
        <img src={icon.url} alt="ACTES Cloud" width={78} height={23} fetchPriority="high" />
      </header>
      {part !== "stations" && (
        <div className="cloud-context-actions">
          <Link to="/cloud/home" search={{ section: "stations" }}>
            <ChevronLeft className="size-4" /> {tr("المحطات")}
          </Link>
          <Link to="/cloud/home" search={{ section: "account" }}>
            <UserRound className="size-4" /> {tr("حسابي")}
          </Link>
        </div>
      )}
      <div className="cloud-dashboard-body mx-auto grid w-full max-w-5xl gap-4 px-4 pb-28 pt-5">
        {part === "stations" && (
          <>
            {!data.portal && (
              <Link
                to="/cloud/home"
                search={{ section: "add" }}
                className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-3 text-sm font-bold"
              >
                <Plus className="size-4" /> {tr("إضافة محطة")}
              </Link>
            )}
            <CloudPlantList systems={data.systems} />
          </>
        )}
        {part === "add" && <CloudAddStation account={data.account} requests={data.requests} />}
        {current && part !== "stations" && part !== "add" && (
          <label className="cloud-station-picker grid gap-2 text-sm font-bold">
            <span>
              <PanelsTopLeft className="size-4" /> {tr("محطاتك")}
              <small>
                {data.systems.length} {tr("محطة")}
              </small>
            </span>
            <select
              aria-label={tr("اختيار المحطة")}
              className="rounded-xl border border-border bg-card p-3 text-foreground"
              value={current.id}
              onChange={(e) =>
                void navigate({ search: (prev) => ({ ...prev, station: e.target.value }) })
              }
            >
              {data.systems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.customer_name || s.station_id}
                </option>
              ))}
            </select>
          </label>
        )}
        {current?.defaultLocation && part !== "add" && (
          <p className="text-xs text-muted-foreground">
            {tr("موقع افتراضي · لم يسجل موقع هذه المحطة بعد")}
          </p>
        )}
        {(part === "devices" || part === "alarms") && (
          <div className="cloud-page-heading">
            <h2>{part === "devices" ? tr("أجهزة المحطة") : tr("تنبيهات المحطة")}</h2>
            <p>
              {part === "devices"
                ? tr("حالة الأجهزة وقراءاتها المقاسة")
                : tr("سجل التنبيهات وحالة معالجتها")}
            </p>
          </div>
        )}
        {part === "settings" && (
          <section className="cloud-settings-top grid gap-4 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-bold">{tr("الإعدادات")}</h2>
            <CloudLanguageChoice />
            <Link className="cloud-account-link" to="/cloud/home" search={{ station, section: "account" }}>
              <UserRound className="size-5" /> {tr("حسابي")}
            </Link>
          </section>
        )}
        {!cloudNeedsStation(part) && !(part === "settings" && current) ? null : !current ? (
          <section className="rounded-2xl border border-border bg-card p-6">
            <p className="mb-2 text-xs font-bold text-primary">
              {tr(
                part === "devices"
                  ? "الأجهزة"
                  : part === "alarms"
                    ? "التنبيهات"
                    : part === "support"
                      ? "الدعم الفني"
                      : part === "reports"
                        ? "تقارير محطتك"
                        : part === "share"
                          ? "مشاركة المحطة"
                          : "نظرة عامة",
              )}
            </p>
            <h2 className="text-xl font-bold">{tr("لا توجد محطات في حسابك بعد")}</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              {tr("أضف محطتك، أو اطلب من مالكها مشاركتها مع بريد حسابك، أو من فريق أكتس ربطها بحسابك. لن نعرض بيانات أي محطة أخرى.")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={() => void navigate({ search: (prev) => ({ ...prev, section: "add" }) })}
              >
                <Plus className="size-4" /> {tr("إضافة محطة")}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  void navigate({ search: (prev) => ({ ...prev, section: "account" }) })
                }
              >
                {tr("حسابي")}
              </Button>
            </div>
          </section>
        ) : (
          <>
            {(part === "station" ||
              part === "support" ||
              part === "devices" ||
              part === "alarms" ||
              part === "settings") && (
              <StationDisplay>
                <StationView
                  key={`${current.id}:${part === "support" ? "station" : part}`}
                  activeTab={
                    part === "devices"
                      ? "devices"
                      : part === "alarms"
                        ? "alarms"
                        : part === "settings"
                          ? "info"
                          : undefined
                  }
                  systemId={current.id}
                  name={current.customer_name || current.station_id}
                  brand={stationBrand(current.brand)}
                  expectedDaily={
                    current.expected_daily_kwh == null ? null : Number(current.expected_daily_kwh)
                  }
                  tariff={Number(current.tariff_per_kwh)}
                  cloudAccess
                  serviceAction={
                    <Button
                      onClick={() =>
                        void navigate({ search: (prev) => ({ ...prev, section: "support" }) })
                      }
                    >
                      <Headphones className="size-4" />
                      {tr("الدعم الفني")}
                    </Button>
                  }
                />
              </StationDisplay>
            )}
            {part === "reports" && (
              <section className="cloud-reports rounded-2xl border border-border bg-card p-5">
                <h2 className="mb-4 flex gap-2 text-lg font-bold">
                  <FileText />
                  {tr("تقارير محطتك")}
                </h2>
                <p className="mb-4 text-sm text-muted-foreground">
                  {tr(
                    "افتح «تقرير المحطة» أدناه. يعتمد التقرير على القياسات المتاحة، ولا نختلق قيماً عند غيابها.",
                  )}
                </p>
                <StationDisplay>
                  <StationView
                    key={current.id}
                    systemId={current.id}
                    name={current.customer_name || current.station_id}
                    brand={stationBrand(current.brand)}
                    expectedDaily={
                      current.expected_daily_kwh == null ? null : Number(current.expected_daily_kwh)
                    }
                    tariff={Number(current.tariff_per_kwh)}
                    cloudAccess
                  />
                </StationDisplay>
              </section>
            )}
            {part === "share" &&
              (current.role === "owner" && !data.portal ? (
                <CloudShare
                  key={current.id}
                  systemId={current.id}
                  name={current.customer_name || current.station_id}
                />
              ) : (
                <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
                  {tr("المشاركة متاحة لمالك المحطة فقط")}
                </p>
              ))}
            {part === "support" && !data.phone && (
              <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
                {tr("أضف رقم جوالك من «حسابي» لفتح محادثة الدعم")}
              </p>
            )}
            {part === "support" && data.phone && (
              <ClientOnly>
                <SupportChatWindow
                  subtitle={`${tr("بخصوص ")}${current.customer_name || current.station_id}${tr("")}`}
                  onClose={() =>
                    void navigate({ search: (prev) => ({ ...prev, section: "station" }) })
                  }
                >
                  <CloudConversation key={current.id} id={current.id} />
                </SupportChatWindow>
              </ClientOnly>
            )}
          </>
        )}
        {part === "account" && (
          <section className="cloud-account grid gap-4 rounded-2xl border border-border bg-card p-6">
            <div className="cloud-account-avatar">
              <UserRound className="size-8" />
            </div>
            <h2 className="text-xl font-bold">{data.profile?.display_name || tr("حسابي")}</h2>
            {data.profile && (
              <p className="text-sm text-muted-foreground">
                {data.profile.username} ·{" "}
                {data.profile.account_type === "installer"
                  ? tr("مهندس / فني (دون صلاحيات إدارية)")
                  : tr("مالك محطة")}
              </p>
            )}
            {data.email && (
              <p>
                {tr("البريد الإلكتروني")}{" "}
                <span dir="ltr" className="block mt-2 font-bold">
                  {data.email}
                </span>
              </p>
            )}
            {data.account ? (
              <>
                <p className="text-sm text-muted-foreground">
                  {tr("تظهر في حسابك كل محطة مرتبطة ببريدك أو مشارَكة معه، والمحطات المرتبطة برقم جوالك بعد التحقق منه.")}
                </p>
                <CloudPhoneLink phone={data.phone} />
              </>
            ) : (
              <>
                <p>
                  {tr("رقم الجوال المثبت")}{" "}
                  <span dir="ltr" className="block mt-2 font-bold">
                    +{data.phone}
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {tr(
                    "محطاتك مرتبطة بهذا الرقم. تعديل رقم الربط يتم عن طريق فريق أكتس لحماية بياناتك.",
                  )}
                </p>
              </>
            )}
            {!data.portal && (
              <Link className="cloud-account-link" to="/cloud/home" search={{ section: "add" }}>
                <Plus className="size-5" /> {tr("إضافة محطة")}
              </Link>
            )}
            {current?.role === "owner" && !data.portal && (
              <Link
                className="cloud-account-link"
                to="/cloud/home"
                search={{ station: current.id, section: "share" }}
              >
                <Share2 className="size-5" /> {tr("مشاركة المحطة")}
              </Link>
            )}
            <p className="text-sm text-muted-foreground">
              {tr(
                "إشعارات الهاتف عند إغلاق التطبيق ليست مفعّلة في هذه النسخة. ردود الدعم تظهر داخل المحادثة.",
              )}
            </p>
            <Link
              className="cloud-account-link"
              to="/cloud/home"
              search={{ station: current?.id, section: "reports" }}
            >
              <FileText className="size-5" /> {tr("تقارير محطتك")}
            </Link>
            <Link
              className="cloud-account-link"
              to="/cloud/home"
              search={{ station: current?.id, section: "support" }}
            >
              <Headphones className="size-5" /> {tr("الدعم الفني")}
            </Link>
            {data.account ? (
              // An email account also leaves its sign-in, or the welcome page would open it again.
              <SignOutButton
                client={lovable.auth}
                callbackURL="/cloud"
                onRedirect={async () => {
                  await logout();
                  qc.clear();
                }}
                onSignedOut={() => end.mutate()}
              >
                <Button variant="outline">
                  <LogOut className="size-4" /> {tr("تسجيل الخروج")}
                </Button>
              </SignOutButton>
            ) : (
              <Button variant="outline" onClick={() => end.mutate()} disabled={end.isPending}>
                <LogOut className="size-4" /> {tr("تسجيل الخروج")}
              </Button>
            )}
            {end.isError && <p role="alert">{tr("تعذر تسجيل الخروج؛ حاول مجدداً.")}</p>}
          </section>
        )}
      </div>
      <nav className="cloud-bottom-nav" aria-label={tr("تنقل ACTES Cloud")}>
        {CLOUD_NAV.map((id) => {
          const item = {
            stations: { label: tr("المحطات"), icon: PanelsTopLeft },
            station: { label: tr("نظرة عامة"), icon: LayoutGrid },
            devices: { label: tr("الأجهزة"), icon: Cpu },
            alarms: { label: tr("التنبيهات"), icon: Bell },
            settings: { label: tr("الإعدادات"), icon: Settings },
          }[id];
          return (
            <Link
              key={id}
              to="/cloud/home"
              search={{ station: id === "stations" ? undefined : current?.id, section: id }}
              aria-current={active === id ? "page" : undefined}
            >
              <item.icon className="size-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <AssistantBubble cloud />
    </main>
  );
}
function CloudConversation({ id }: { id: string }) {
  const { tr, language, direction } = useCloudLanguage();
  const list = useServerFn(cloudSupportList),
    send = useServerFn(cloudSupportSend);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["cloud:messages", id],
    queryFn: () => list({ data: { systemId: id } }),
    meta: { private: true },
    refetchInterval: 4000,
    gcTime: 0,
    retry: false,
  });
  const [text, setText] = useState("");
  const [request, setRequest] = useState<{ id: string; text: string } | null>(null);
  const mutation = useMutation({
    mutationFn: (r: { id: string; text: string }) =>
      send({ data: { systemId: id, requestId: r.id, text: r.text } }),
    onSuccess: () => {
      setText("");
      setRequest(null);
      void qc.invalidateQueries({ queryKey: ["cloud:messages", id] });
    },
  });
  return (
    <section className="cloud-conversation flex min-h-0 flex-1 flex-col">
      <div
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-muted/40 p-3"
        aria-live="polite"
      >
        {q.isPending ? (
          <p role="status">{tr("جارٍ تحميل المحادثة…")}</p>
        ) : q.isError ? (
          <div>
            <p role="alert">{tr("تعذر تحميل المحادثة")}</p>
            <Button variant="outline" onClick={() => void q.refetch()}>
              {tr("إعادة المحاولة")}
            </Button>
          </div>
        ) : q.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {tr("اكتب رسالتك وسيجيبك فريق الدعم الفني هنا.")}
          </p>
        ) : (
          q.data.map((m) => (
            <article
              key={m.id}
              className={
                m.direction === "customer" ? "cloud-message-customer" : "cloud-message-team"
              }
            >
              <p className="whitespace-pre-wrap break-words text-sm">{m.text}</p>
              <time className="mt-2 block text-[10px] opacity-60">
                {new Date(m.created_at).toLocaleString(language)}
              </time>
            </article>
          ))
        )}
      </div>
      <form
        className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || mutation.isPending) return;
          const r =
            request && request.text === text.trim()
              ? request
              : { id: crypto.randomUUID(), text: text.trim() };
          setRequest(r);
          mutation.mutate(r);
        }}
      >
        <label className="sr-only" htmlFor="cloud-message">
          {tr("رسالتك للدعم")}
        </label>
        <input
          id="cloud-message"
          value={text}
          maxLength={2000}
          disabled={mutation.isPending}
          onChange={(e) => setText(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-sm"
          placeholder={tr("اكتب رسالتك...")}
        />
        <Button
          disabled={!text.trim() || mutation.isPending}
          type="submit"
          size="icon"
          className="shrink-0 rounded-full"
          aria-label={mutation.isError ? tr("إعادة إرسال الرسالة") : tr("إرسال")}
        >
          <Send className="size-4" />
        </Button>
        {mutation.isPending && (
          <span role="status" className="sr-only">
            {tr("جارٍ الإرسال…")}
          </span>
        )}
        {mutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {tr("تعذر الإرسال؛ يمكنك إعادة المحاولة دون تكرار الرسالة.")}
          </p>
        )}
      </form>
    </section>
  );
}
