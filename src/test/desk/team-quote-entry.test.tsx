import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const state = vi.hoisted(() => ({ mode: null as string | null, props: null as Record<string, unknown> | null, login: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/desk/quote-access.functions", () => ({ getAccess: async () => ({ mode: state.mode }), loginAccess: state.login }));
vi.mock("@/components/desk/QuoteBuilder", () => ({ QuoteBuilder: (props: Record<string, unknown>) => { state.props = props; return <h2>إنشاء عرض سعر</h2>; } }));
import { TeamQuoteEntry } from "@/components/desk/TeamQuoteEntry";
beforeEach(() => { state.mode = null; state.props = null; state.login.mockReset(); });
afterEach(cleanup);
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><TeamQuoteEntry /></QueryClientProvider>);
it("blocks the direct path until registered-phone/shared-password entry then restores reports and archive mode", async () => {
  state.login.mockImplementation(async () => { state.mode = "user"; return { mode: "user" }; });
  show();
  const phone = await screen.findByLabelText("رقم الهاتف");
  expect(state.props).toBeNull();
  fireEvent.change(phone, { target: { value: "770000001" } });
  fireEvent.change(screen.getByLabelText("كلمة مرور الفريق"), { target: { value: "test-shared-password" } });
  fireEvent.click(screen.getByRole("button", { name: /^دخول$/ }));
  expect(await screen.findByRole("heading", { name: "إنشاء عرض سعر" })).toBeInTheDocument();
  expect(state.props).toMatchObject({ userMode: true, presetPhone: "", pw: "" });
  expect(state.props?.["publicMode"]).toBeUndefined();
});
it("restores a verified team session on reload", async () => {
  state.mode = "user"; show();
  expect(await screen.findByRole("heading", { name: "إنشاء عرض سعر" })).toBeInTheDocument();
  expect(screen.queryByLabelText("كلمة مرور الفريق")).not.toBeInTheDocument();
});
it("does not reuse an administrator session as a team login", async () => {
  state.mode = "admin"; show();
  expect(await screen.findByLabelText("رقم الهاتف")).toBeInTheDocument();
  expect(state.props).toBeNull();
});
