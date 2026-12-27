import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessLogin } from "@/components/desk/AccessLogin";
import { GATE_PW } from "@/lib/app-gate";
const api = vi.hoisted(() => ({ login: vi.fn(), access: vi.fn(), link: vi.fn(), monitoring: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/lib/desk/quote-access.functions", () => ({ loginAccess: api.login, resumeTeamAccess: api.access, linkTeamPhone: api.link }));
vi.mock("@/components/desk/FrontendRedirect", () => ({ FrontendRedirect: () => null }));
vi.mock("@/lib/desk/use-back-layer", () => ({ useBackLayer: () => {} }));
vi.mock("@/components/desk/monitoring/MonitoringAdmin", () => ({
  MonitoringAdmin: (props: unknown) => {
    api.monitoring(props);
    return null;
  },
}));
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(cleanup);
it("asks a new device for its registered phone once before opening administration quotes, with no second password", async () => {
  const onOk = vi.fn();
  api.access.mockResolvedValue({ linked: false });
  api.link.mockResolvedValue({ mode: "user" });
  render(<QueryClientProvider client={new QueryClient()}><AccessLogin onOk={onOk} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "إدارة المسارات" }));
  fireEvent.click(screen.getByRole("button", { name: "مسار الإدارة" }));
  const phone = await screen.findByLabelText("رقم هاتفك المسجّل في فريق الإدارة");
  expect(onOk).not.toHaveBeenCalled();
  expect(document.querySelector('input[type="password"]')).toBeNull();
  fireEvent.change(phone, { target: { value: "770000001" } });
  fireEvent.click(screen.getByRole("button", { name: "دخول" }));
  await waitFor(() => expect(onOk).toHaveBeenCalledWith("user", "", "user"));
  expect(api.link).toHaveBeenCalledWith({ data: { phone: "770000001" } });
});
it("keeps the member label of a browser with a saved team entry", async () => {
  const onOk = vi.fn();
  api.access.mockResolvedValue({ linked: true });
  render(<QueryClientProvider client={new QueryClient()}><AccessLogin onOk={onOk} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "إدارة المسارات" }));
  fireEvent.click(screen.getByRole("button", { name: "مسار الإدارة" }));
  await waitFor(() => expect(onOk).toHaveBeenCalledWith("user", "", "user"));
  expect(api.login).not.toHaveBeenCalled();
});
it("opens monitoring with a saved administrator credential once the server validates it", async () => {
  localStorage.setItem("actes_pw", "test-staff-credential");
  api.login.mockResolvedValue({ mode: "admin" });
  render(<AccessLogin onOk={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "متابعة محطات العملاء" }));
  await waitFor(() =>
    expect(api.monitoring).toHaveBeenCalledWith({ pw: "test-staff-credential", readOnly: false }),
  );
  expect(api.login).toHaveBeenCalledWith({
    data: { mode: "admin", password: "test-staff-credential" },
  });
});
it("opens monitoring with the app entry code on a device without an administrator credential", async () => {
  api.login.mockResolvedValue({ mode: "admin" });
  render(<AccessLogin onOk={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "متابعة محطات العملاء" }));
  await waitFor(() => expect(api.monitoring).toHaveBeenCalledWith({ pw: GATE_PW, readOnly: false }));
  expect(api.login).toHaveBeenCalledWith({ data: { mode: "admin", password: GATE_PW } });
});
it("does not open monitoring when the server rejects both the saved credential and the entry code", async () => {
  localStorage.setItem("actes_pw", "invalid-test-credential");
  api.login.mockRejectedValue(new Error("كلمة المرور غير صحيحة"));
  render(<AccessLogin onOk={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "متابعة محطات العملاء" }));
  await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
  expect(api.monitoring).not.toHaveBeenCalled();
  expect(localStorage.getItem("actes_pw")).toBeNull();
});
it("keeps «مسؤول النظام» behind the administrator password", () => {
  render(<AccessLogin onOk={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "مسؤول النظام" }));
  expect(screen.getByLabelText("كلمة مرور المسؤول")).toBeTruthy();
  expect(api.login).not.toHaveBeenCalled();
});
