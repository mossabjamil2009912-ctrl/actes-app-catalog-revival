import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminCloudDecide, adminCloudRequests } from "@/lib/desk/cloud-admin.functions";
import { Button } from "@/components/desk/ui/button";

/** Staff: station requests sent from ACTES Cloud accounts; hidden while there are none. */
export function CloudStationRequests({ pw, onDecided }: { pw: string; onDecided: () => void }) {
  const qc = useQueryClient();
  const list = useServerFn(adminCloudRequests),
    decide = useServerFn(adminCloudDecide);
  const key = ["admin-cloud-requests"];
  const q = useQuery({
    queryKey: key,
    queryFn: () => list({ data: { pw } }),
    refetchInterval: 60_000,
  });
  const mutation = useMutation({
    mutationFn: (input: { id: string; approve: boolean }) => decide({ data: { pw, ...input } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: key });
      onDecided();
    },
  });
  if (!q.data?.length) return null;
  return (
    <section
      aria-label="طلبات إضافة محطات من ACTES Cloud"
      className="col-span-full grid gap-2 rounded-lg border border-border bg-card p-3"
    >
      <h2 className="font-bold">طلبات إضافة محطات من ACTES Cloud ({q.data.length})</h2>
      <p className="text-xs text-muted-foreground">
        تأكد من رقم المحطة وصاحبها قبل الاعتماد: الاعتماد يربط الحساب مالكًا للمحطة، وينشئ المحطة إن لم تكن مضافة.
      </p>
      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}
      <ul className="grid gap-2">
        {q.data.map((r) => (
          <li
            key={r.id}
            className="grid gap-2 rounded-md border border-border p-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <span className="min-w-0">
              <span dir="ltr" className="block truncate font-bold">
                {r.email}
              </span>
              <span className="block break-words text-muted-foreground">
                {r.station_name ? `${r.station_name} · ` : ""}
                <span dir="ltr">
                  {r.brand} · {r.station_id}
                  {r.serial ? ` · ${r.serial}` : ""}
                </span>
              </span>
            </span>
            <span className="flex shrink-0 gap-2">
              <Button
                size="sm"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ id: r.id, approve: true })}
              >
                اعتماد
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ id: r.id, approve: false })}
              >
                رفض
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
