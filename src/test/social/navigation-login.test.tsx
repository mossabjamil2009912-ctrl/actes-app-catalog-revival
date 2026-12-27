import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/social/AppShell";

const state = vi.hoisted(() => ({ unlocked: false, navigate: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@tanstack/react-router", () => ({
  useHydrated: () => true,
  useRouter: () => ({ navigate: state.navigate }),
  Link: ({ to, preload: _preload, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; preload?: string | boolean }) => <a href={to} {...props}>{children}</a>,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/social/publisher.functions", () => ({ logoutPublisher: vi.fn() }));
vi.mock("@/components/social/PublisherAccess", () => ({ usePublisherAccess: () => state.unlocked }));
vi.mock("@/components/social/PublisherLogin", () => ({
  PublisherLogin: ({ open, onOpenChange, onSignedIn }: { open: boolean; onOpenChange: (open: boolean) => void; onSignedIn: () => Promise<void> }) => open ? <div role="dialog">
    <button onClick={() => onSignedIn().catch(() => {})}>نجاح الدخول</button>
    <button onClick={() => onOpenChange(false)}>إغلاق</button>
  </div> : null,
}));

function showShell() {
  render(<QueryClientProvider client={new QueryClient()}><AppShell>المحتوى</AppShell></QueryClientProvider>);
}
afterEach(() => { cleanup(); state.unlocked = false; vi.clearAllMocks(); });

describe("Navigation password prompt", () => {
  it.each(["الحسابات المرتبطة", "المنشورات المجدولة", "سجل المنشورات", "مكتبة الوسائط", "الإحصائيات", "الإعدادات"])("opens login instead of navigating to %s when signed out", (name) => {
    showShell();
    expect(fireEvent.click(screen.getByRole("link", { name }))).toBe(false);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("continues to the selected page after successful login", async () => {
    showShell();
    fireEvent.click(screen.getByRole("link", { name: "مكتبة الوسائط" }));
    fireEvent.click(screen.getByRole("button", { name: "نجاح الدخول" }));
    await vi.waitFor(() => expect(state.navigate).toHaveBeenCalledWith({ to: "/social/media" }));
  });
  it("keeps normal navigation for an unlocked publisher", () => {
    state.unlocked = true;
    showShell();
    expect(fireEvent.click(screen.getByRole("link", { name: "مكتبة الوسائط" }))).toBe(true);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});