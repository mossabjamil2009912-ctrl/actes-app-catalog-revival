import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/desk/ui/button";
import { loginAccess } from "@/lib/desk/quote-access.functions";

export function UserLoginForm({ onOk }: { onOk: () => void }) {
  const login = useServerFn(loginAccess);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const mutation = useMutation({
    mutationFn: (variables: { data: { mode: "user"; phone: string; password: string } }) => login(variables),
    onSuccess: () => { setPassword(""); onOk(); },
  });
  return <form className="space-y-3" onSubmit={(e) => {
    e.preventDefault();
    mutation.mutate({ data: { mode: "user", phone, password } });
  }}>
    <label className="block text-sm font-semibold">رقم الهاتف
      <input type="tel" dir="ltr" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3" />
    </label>
    <label className="block text-sm font-semibold">كلمة مرور الفريق
      <input type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3" />
    </label>
    {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
    <Button type="submit" className="w-full" disabled={mutation.isPending}>{mutation.isPending ? "جاري التحقق..." : "دخول"}</Button>
  </form>;
}
