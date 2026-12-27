import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Share2, Trash2, Phone } from "lucide-react";
import { useCloudLanguage } from "@/components/desk/CloudLanguage";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import {
  cloudPhoneRemove,
  cloudPhoneRequest,
  cloudPhoneVerify,
  cloudRequestStation,
  cloudShareAdd,
  cloudShareList,
  cloudShareRemove,
} from "@/lib/desk/cloud-stations.functions";

type StationRequest = {
  id: string;
  brand: string;
  station_id: string;
  station_name: string;
  status: string;
};
const BRANDS = [
  { id: "solis", label: "Solis" },
  { id: "deye", label: "Deye" },
  { id: "huawei", label: "Huawei" },
  { id: "lipower", label: "LiPower" },
  { id: "sunsynk", label: "Sunsynk" },
] as const;
type Brand = (typeof BRANDS)[number]["id"];
const field = "rounded-xl border border-border bg-card p-3 text-foreground";

/** An account asks to add a station; it appears after the ACTES team approves the request. */
export function CloudAddStation({
  account,
  requests,
}: {
  account: boolean;
  requests: StationRequest[];
}) {
  const { tr } = useCloudLanguage();
  const qc = useQueryClient();
  const send = useServerFn(cloudRequestStation);
  const [brand, setBrand] = useState<Brand>("solis");
  const [stationId, setStationId] = useState("");
  const [serial, setSerial] = useState("");
  const [name, setName] = useState("");
  const mutation = useMutation({
    mutationFn: () => send({ data: { brand, stationId, serial, name } }),
    onSuccess: async () => {
      setStationId("");
      setSerial("");
      setName("");
      await qc.invalidateQueries({ queryKey: ["cloud:home"] });
    },
  });
  return (
    <section className="grid gap-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Plus className="size-5" /> {tr("إضافة محطة")}
      </h2>
      {!account ? (
        <p className="text-sm text-muted-foreground">
          {tr("إضافة المحطات ومشاركتها متاحة للحسابات المسجلة بالبريد الإلكتروني. سجّل الخروج ثم أنشئ حساباً جديداً.")}
        </p>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <p className="text-sm text-muted-foreground">
            {tr("اكتب بيانات محطتك كما تظهر في تطبيق الشركة المصنّعة. يراجع فريق أكتس الطلب ثم تظهر المحطة في حسابك.")}
          </p>
          <label className="grid gap-2 text-sm font-bold">
            {tr("الشركة المصنّعة")}
            <select
              className={field}
              value={brand}
              onChange={(e) =>
                setBrand(BRANDS.find((b) => b.id === e.target.value)?.id ?? "solis")
              }
            >
              {BRANDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>
          <Input
            aria-label={tr("رقم المحطة")}
            placeholder={tr("رقم المحطة")}
            dir="ltr"
            required
            maxLength={60}
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
          />
          <Input
            aria-label={tr("الرقم التسلسلي للعاكس (اختياري)")}
            placeholder={tr("الرقم التسلسلي للعاكس (اختياري)")}
            dir="ltr"
            maxLength={60}
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
          />
          <Input
            aria-label={tr("اسم المحطة (اختياري)")}
            placeholder={tr("اسم المحطة (اختياري)")}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" disabled={mutation.isPending || !stationId.trim()}>
            {mutation.isPending ? tr("جارٍ المتابعة…") : tr("إرسال طلب الإضافة")}
          </Button>
          {mutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              {tr(mutation.error.message)}
            </p>
          )}
          {mutation.isSuccess && (
            <p role="status" className="text-sm text-muted-foreground">
              {tr("وصل طلبك. ستظهر المحطة في حسابك بعد اعتماد فريق أكتس.")}
            </p>
          )}
        </form>
      )}
      {requests.length > 0 && (
        <div className="grid gap-2">
          <h3 className="text-sm font-bold">{tr("طلباتك")}</h3>
          <ul className="grid gap-2">
            {requests.map((r) => (
              <li
                key={r.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-3 text-sm"
              >
                <span className="min-w-0 truncate">
                  {r.station_name || r.station_id}{" "}
                  <small dir="ltr" className="text-muted-foreground">
                    {r.brand} · {r.station_id}
                  </small>
                </span>
                <b className="shrink-0">
                  {r.status === "approved"
                    ? tr("معتمد")
                    : r.status === "rejected"
                      ? tr("مرفوض")
                      : tr("بانتظار الاعتماد")}
                </b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** The owner lets another account see this station, and can take that back at any time. */
export function CloudShare({ systemId, name }: { systemId: string; name: string }) {
  const { tr } = useCloudLanguage();
  const qc = useQueryClient();
  const list = useServerFn(cloudShareList),
    add = useServerFn(cloudShareAdd),
    remove = useServerFn(cloudShareRemove);
  const [email, setEmail] = useState("");
  const key = ["cloud:share", systemId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => list({ data: { systemId } }),
    meta: { private: true },
    gcTime: 0,
    retry: false,
  });
  const share = useMutation({
    mutationFn: () => add({ data: { systemId, email } }),
    onSuccess: async () => {
      setEmail("");
      await qc.invalidateQueries({ queryKey: key });
    },
  });
  const unshare = useMutation({
    mutationFn: (accessId: string) => remove({ data: { systemId, accessId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return (
    <section className="grid gap-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Share2 className="size-5" /> {tr("مشاركة المحطة")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {name} · {tr("اكتب بريد حساب ACTES Cloud الذي تريد أن يشاهد هذه المحطة. تظهر عنده عند دخوله، ويمكنك إلغاء المشاركة في أي وقت.")}
      </p>
      <form
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          share.mutate();
        }}
      >
        <Input
          aria-label={tr("بريد الحساب")}
          placeholder={tr("بريد الحساب")}
          type="email"
          dir="ltr"
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" disabled={share.isPending || !email.trim()}>
          {share.isPending ? tr("جارٍ المتابعة…") : tr("مشاركة")}
        </Button>
      </form>
      {(share.isError || unshare.isError || q.isError) && (
        <p role="alert" className="text-sm text-destructive">
          {tr((share.error ?? unshare.error ?? q.error)?.message ?? "")}
        </p>
      )}
      <ul className="grid gap-2" aria-label={tr("الحسابات التي تشاهد المحطة")}>
        {(q.data ?? []).map((row) => (
          <li
            key={row.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-3 text-sm"
          >
            <span className="min-w-0">
              <span dir="ltr" className="block truncate font-bold">
                {row.email}
              </span>
              <small className="text-muted-foreground">
                {row.role === "owner" ? tr("مالك · مرتبط من فريق أكتس") : tr("مشاهد")}
              </small>
            </span>
            {row.role !== "owner" && (
              <Button
                variant="outline"
                size="icon"
                className="shrink-0"
                aria-label={`${tr("إلغاء المشاركة")} ${row.email}`}
                disabled={unshare.isPending}
                onClick={() => unshare.mutate(row.id)}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </li>
        ))}
        {q.isSuccess && q.data.length === 0 && (
          <li className="text-sm text-muted-foreground">{tr("لم تشارك هذه المحطة مع أحد بعد.")}</li>
        )}
      </ul>
    </section>
  );
}

/** Optional: a number verified by SMS brings its stations into the account and opens support chat. */
export function CloudPhoneLink({ phone }: { phone: string | null }) {
  const { tr } = useCloudLanguage();
  const qc = useQueryClient();
  const request = useServerFn(cloudPhoneRequest),
    verify = useServerFn(cloudPhoneVerify),
    remove = useServerFn(cloudPhoneRemove);
  const [value, setValue] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const done = async () => {
    setSent(false);
    setValue("");
    setCode("");
    setMessage("");
    await qc.invalidateQueries({ queryKey: ["cloud:home"] });
  };
  const ask = useMutation({
    mutationFn: () => request({ data: { phone: value } }),
    onError: (e: Error) => setMessage(e.message),
    onSuccess: (r) => {
      setMessage(r.ready ? "" : r.message);
      setSent(r.ready);
    },
  });
  const confirm = useMutation({
    mutationFn: () => verify({ data: { code } }),
    onError: (e: Error) => setMessage(e.message),
    onSuccess: done,
  });
  const drop = useMutation({
    mutationFn: () => remove(),
    onError: (e: Error) => setMessage(e.message),
    onSuccess: done,
  });
  return (
    <div className="grid gap-3 rounded-xl border border-border p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <Phone className="size-4" /> {tr("رقم الجوال (اختياري)")}
      </h3>
      {phone ? (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <span dir="ltr" className="font-bold">
            +{phone}
          </span>
          <Button variant="outline" disabled={drop.isPending} onClick={() => drop.mutate()}>
            {tr("حذف الرقم")}
          </Button>
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setMessage("");
            if (sent) confirm.mutate();
            else ask.mutate();
          }}
        >
          <p className="text-sm text-muted-foreground">
            {tr("أضف رقمك وتحقق منه برسالة لتظهر المحطات المرتبطة به في حسابك ولفتح محادثة الدعم الفني.")}
          </p>
          {sent ? (
            <Input
              aria-label={tr("رمز التحقق")}
              placeholder={tr("رمز التحقق من 6 أرقام")}
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={6}
              pattern="[0-9]{6}"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          ) : (
            <Input
              aria-label={tr("رقم الجوال")}
              placeholder={tr("رقم الجوال")}
              type="tel"
              inputMode="tel"
              dir="ltr"
              maxLength={30}
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          )}
          <Button type="submit" variant="outline" disabled={ask.isPending || confirm.isPending}>
            {sent ? tr("تحقق من الرمز") : tr("إرسال رمز التحقق")}
          </Button>
        </form>
      )}
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {tr(message)}
        </p>
      )}
    </div>
  );
}
