import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listTeamDevices, decideTeamDevice } from "@/lib/desk/team-device.functions";
import { Button } from "./ui/button";

const states: Record<string, string> = { pending: "بانتظار الاعتماد", approved: "معتمد", rejected: "مرفوض", revoked: "ملغى" };

export function TeamDevices({ pw }: { pw: string }) {
  const list = useServerFn(listTeamDevices);
  const decide = useServerFn(decideTeamDevice);
  const qc = useQueryClient();
  const key = ["desk-team-devices"];
  const query = useQuery({ queryKey: key, queryFn: () => list({ data: { pw } }), gcTime: 0, staleTime: 0 });
  const mutation = useMutation({ mutationFn: decide, onSuccess: () => qc.invalidateQueries({ queryKey: key }) });
  return <section className="space-y-2 border-b border-border pb-3" aria-label="اعتماد أجهزة الفريق">
    <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">أجهزة الفريق</h3><Button size="sm" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>تحديث الطلبات</Button></div>
    <p className="text-xs text-muted-foreground">طابق معرّف الطلب مع الجهاز الذي يعرضه العضو قبل الاعتماد. لا تعتمد جهازًا من الرقم وحده.</p>
    {query.isPending && <p className="text-sm">جارٍ تحميل الأجهزة...</p>}
    {(query.error || mutation.error) && <p role="alert" className="text-sm text-destructive">{(query.error || mutation.error)?.message}</p>}
    {query.data?.length === 0 && <p className="text-xs text-muted-foreground">لا توجد طلبات أجهزة.</p>}
    {query.data?.map(device => <article key={device.id} className="space-y-2 rounded-lg border border-border p-3 text-sm">
      <div className="font-semibold">{device.user_team?.name ?? "عضو الفريق"} · {states[device.status]}</div>
      <div dir="ltr" className="text-right">{device.user_team?.phone} · {device.match_code}</div>
      <p className="break-words text-xs text-muted-foreground">{device.label}</p>
      <p className="text-xs text-muted-foreground">{new Date(device.created_at).toLocaleString("ar")}</p>
      <div className="flex flex-wrap gap-2">
        {(device.status !== "approved" || Date.parse(device.expires_at) <= Date.now()) && <Button size="sm" disabled={mutation.isPending || !device.user_team?.active} onClick={() => {
          if (confirm(`هل طابقت معرّف الجهاز ${device.match_code} مع العضو نفسه؟`)) mutation.mutate({ data: { pw, id: device.id, status: "approved" } });
        }}>اعتماد الجهاز</Button>}
        {device.status === "pending" && <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { pw, id: device.id, status: "rejected" } })}>رفض الطلب</Button>}
        {device.status === "approved" && <Button size="sm" variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { pw, id: device.id, status: "revoked" } })}>إلغاء الاعتماد</Button>}
      </div>
    </article>)}
    {query.data?.length === 200 && <p className="text-xs text-muted-foreground">تظهر أحدث 200 جهاز.</p>}
  </section>;
}
