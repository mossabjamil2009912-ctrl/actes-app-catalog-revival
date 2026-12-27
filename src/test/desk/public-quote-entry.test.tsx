import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const state = vi.hoisted(() => ({ enter: vi.fn(async () => ({ ok: true })), props: null as Record<string, unknown> | null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/desk/public-calculation.functions", () => ({ enterPublicCalculation: state.enter }));
vi.mock("@/components/desk/QuoteBuilder", () => ({ QuoteBuilder: (props: Record<string, unknown>) => { state.props = props; return <h2>إنشاء عرض سعر</h2>; } }));
import { PublicQuoteEntry } from "@/components/desk/PublicQuoteEntry";
afterEach(cleanup);
it("opens the calculator automatically without a credential form and forces local public mode", async () => {
  render(<QueryClientProvider client={new QueryClient()}><PublicQuoteEntry /></QueryClientProvider>);
  expect(await screen.findByRole("heading", { name: "إنشاء عرض سعر" })).toBeInTheDocument();
  expect(state.enter).toHaveBeenCalledWith();
  expect(state.props).toMatchObject({ userMode: true, publicMode: true, presetPhone: "", pw: "" });
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});