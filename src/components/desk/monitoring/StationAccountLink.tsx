import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Trash2, X } from "lucide-react";
import {
  adminCloudAccessList,
  adminCloudLink,
  adminCloudUnlink,
} from "@/lib/desk/cloud-admin.functions";
import { Button } from "@/components/desk/ui/button";
import { Input } from "@/components/desk/ui/input";
import { useBackLayer } from "@/lib/desk/use-back-layer";

/** Staff: link this station to ACTES Cloud accounts by email, beside the customer phone. */
export function StationAccountLink({ pw, systemId }: { pw: string; systemId: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"owner" | "viewer">("owner");
  const qc = useQueryClient();
  const list = useServerFn(adminCloudAccessList),
    link = useServerFn(adminCloudLink),
    unlink = useServerFn(adminCloudUnlink);
  useBackLayer(open, () => setOpen(false));
  const key = ["admin-cloud-access", systemId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => list({ data: { pw, systemId } }),
    enabled: open,
    gcTime: 0,
  });
  const add = useMutation({
    mutationFn: () => link({ data: { pw, systemId, email, role } }),
    onSuccess: async () => {
      setEmail("");
      await qc.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => unlink({ data: { pw, id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  const failure = add.error ?? remove.error ?? q.error;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Mail className="size-4" />
        ربط حساب ACTES Cloud
      </Button>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            dir="rtl"
            className="grid max-h-[85dvh] w-full max-w-sm gap-4 overflow-y-auto rounded-lg border border-border bg-background p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold">حسابات ACTES Cloud المرتبطة</h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="إغلاق ربط الحسابات"
                onClick={() => setOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              تظهر المحطة لصاحب البريد عند دخوله إلى ACTES Cloud بهذا البريد، حتى لو أنشأ حسابه لاحقًا.
            </p>
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                add.mutate();
              }}
            >
              <Input
                aria-label="بريد حساب ACTES Cloud"
                placeholder="بريد الحساب"
                type="email"
                dir="ltr"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <label className="grid gap-2 text-sm">
                الصلاحية
                <select
                  className="rounded-md border border-border bg-background p-2"
                  value={role}
                  onChange={(e) => setRole(e.target.value === "viewer" ? "viewer" : "owner")}
                >
                  <option value="owner">مالك — يشاهد ويشارك المحطة</option>
                  <option value="viewer">مشاهد — يشاهد فقط</option>
                </select>
              </label>
              <Button type="submit" disabled={add.isPending || !email.trim()}>
                {add.isPending ? "جارٍ الحفظ…" : "ربط الحساب"}
              </Button>
            </form>
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure.message}
              </p>
            )}
            <ul className="grid gap-2" aria-label="الحسابات المرتبطة بالمحطة">
              {(q.data ?? []).map((row) => (
                <li
                  key={row.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border p-2 text-sm"
                >
                  <span className="min-w-0">
                    <span dir="ltr" className="block truncate font-bold">
                      {row.email}
                    </span>
                    <small className="text-muted-foreground">
                      {row.role === "owner" ? "مالك" : "مشاهد"} ·{" "}
                      {row.granted_by === "admin" ? "ربط الإدارة" : "مشاركة من المالك"}
                    </small>
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                    aria-label={`إلغاء ربط ${row.email}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(row.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
              {q.isSuccess && q.data.length === 0 && (
                <li className="text-sm text-muted-foreground">لا يوجد حساب مرتبط بهذه المحطة بعد.</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
