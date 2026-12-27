import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const fake = vi.hoisted(() => ({ prepare: vi.fn(), download: vi.fn(), finish: vi.fn(), fetch: vi.fn(), buildSld: vi.fn(), upload:vi.fn(), vector:vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/desk/customer-documents.functions", () => ({ prepareCustomerDocument: fake.prepare, downloadCustomerDocument: fake.download, finishCustomerDocument: fake.finish }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {storage:{from:()=>({uploadToSignedUrl:fake.upload})}} }));
vi.mock("@/lib/desk/dom-pdf",()=>({vectorFlowPdf:fake.vector}));
vi.mock("@/lib/desk/use-back-layer", () => ({ useBackLayer: vi.fn() }));
vi.mock("@/lib/desk/sld-pdf", () => ({ buildSld: fake.buildSld }));
vi.mock("@/components/desk/PdfView", async () => {
  const { usePrintAccess } = await import("@/lib/desk/print-access");
  return { PdfView: () => <div>معاينة PDF{usePrintAccess() && <button>طباعة</button>}</div> };
});
import { CustomerDocumentActions } from "@/components/desk/CustomerDocumentActions";
import { DOCUMENT_LABELS } from "@/lib/desk/customer-documents";
import { assistantRequestNotice } from "@/lib/desk/assistant-presentation";
beforeEach(() => {
  vi.clearAllMocks();
  fake.prepare.mockResolvedValue({ ready: true, code: "DOC-0123456789ABCDEF0123", quoteNo: "ACTES-Q-123" });
  fake.download.mockResolvedValue({ url: "https://example.test/quote.pdf" });
  fake.fetch.mockResolvedValue(new Response("pdf"));
  fake.buildSld.mockResolvedValue(new Uint8Array([1, 2, 3]));
  vi.stubGlobal("URL", class extends URL {
    static override createObjectURL() { return "blob:test-diagram"; }
    static override revokeObjectURL() {}
  });
  vi.stubGlobal("fetch", fake.fetch);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <CustomerDocumentActions pw="" hasSpec name="عميل اختبار" daily={100} loads={null} ensureQuote={async () => "quote-id"} />
  </QueryClientProvider>);
}
it.each(["sld", "pvsyst", "feas"] as const)("offers %s only through the company WhatsApp request", async (kind) => {
  mount(); fireEvent.click(screen.getByRole("button", { name: DOCUMENT_LABELS[kind] }));
  const link = await screen.findByRole("link", { name: "إشعار وتأكيد الطلب عبر واتساب" });
  expect(screen.getByText(assistantRequestNotice(kind))).toBeVisible();
  expect(new URL(link.getAttribute("href")!).searchParams.get("text")).toContain("ACTES-Q-123. رمز الطلب: DOC-0123456789ABCDEF0123");
  expect(fake.prepare).toHaveBeenCalledOnce();
  expect(fake.download).not.toHaveBeenCalled();
  expect(fake.fetch).not.toHaveBeenCalled();
  expect(screen.queryByText("معاينة PDF")).toBeNull();
});
it.each(["quote", "catalogs"] as const)("keeps %s directly viewable after requesting it", async (kind) => {
  mount(); fireEvent.click(screen.getByRole("button", { name: DOCUMENT_LABELS[kind] }));
  expect(await screen.findByText("معاينة PDF")).toBeVisible();
  expect(fake.download).toHaveBeenCalledOnce();
  expect(screen.queryByRole("link", { name: "إشعار وتأكيد الطلب عبر واتساب" })).toBeNull();
});
it("shows locally generated quote bytes while upload is pending without downloading the PDF",async()=>{
  fake.prepare.mockResolvedValue({ready:false,layout:"flow",html:"quote",path:"quote.pdf",uploadToken:"test",code:"DOC-0123456789ABCDEF0123"});
  fake.vector.mockResolvedValue(new Uint8Array([1,2,3]));
  let finish!: (value:{error:null})=>void;
  fake.upload.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
  mount();fireEvent.click(screen.getByRole("button",{name:"عرض السعر"}));
  expect(await screen.findByText("معاينة PDF")).toBeVisible();
  expect(fake.download).not.toHaveBeenCalled();expect(fake.fetch).not.toHaveBeenCalled();
  finish({error:null});
  await vi.waitFor(()=>expect(fake.finish).toHaveBeenCalledOnce());
  expect(fake.fetch).not.toHaveBeenCalled();
});
const source = [
  { key: "INV_DEYE_8K_1P", name: "إنفرتر دايا 8 كيلو", category: "inverters", qty: 1, price: 100 },
  { key: "PV_SUNTECH_720", name: "ألواح سنتك 720 وات", category: "panels", qty: 11, price: 10 },
];
function mountEditable(onEdit = vi.fn(), ensure = vi.fn(async () => "updated-quote")) {
  function Workspace() {
    const [lines, setLines] = useState<import("@/lib/desk/report-spec").ReportLine[]>(source);
    return <CustomerDocumentActions pw="" hasSpec name="عميل اختبار" daily={100} loads={null}
      lines={lines} availableLines={source} ensureQuote={ensure} onEditSystem={(next) => { onEdit(next); setLines(next); }} />;
  }
  render(<QueryClientProvider client={new QueryClient()}><Workspace /></QueryClientProvider>);
  return { onEdit, ensure };
}
it("edits only the customer's current system and cancelling preserves the source", () => {
  const { onEdit } = mountEditable();
  fireEvent.click(screen.getByRole("button", { name: "تعديل المنظومة" }));
  fireEvent.change(screen.getByLabelText("كمية ألواح سنتك 720 وات"), { target: { value: "12" } });
  fireEvent.click(screen.getByRole("button", { name: "إلغاء" }));
  expect(onEdit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "تعديل المنظومة" }));
  expect(screen.getByLabelText("كمية ألواح سنتك 720 وات")).toHaveValue(11);
  fireEvent.change(screen.getByLabelText("كمية ألواح سنتك 720 وات"), { target: { value: "12" } });
  fireEvent.click(screen.getByRole("button", { name: "تطبيق وتحديث الملف" }));
  expect(onEdit.mock.calls[0]?.[0].find((l: {key:string}) => l.key === "PV_SUNTECH_720").qty).toBe(12);
  expect(source[1]?.qty).toBe(11);
  expect(onEdit.mock.calls[0]?.[0].find((l: {key:string}) => l.key === "PV_SUNTECH_720").price).toBe(10);
});
it("retains edited strings for the WhatsApp file without previewing the diagram", async () => {
  const { ensure, onEdit } = mountEditable();
  fireEvent.click(screen.getByRole("button", { name: "تعديل الاسترنقات" }));
  fireEvent.change(screen.getByLabelText("عدد الاسترنقات"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("ألواح استرنق 1"), { target: { value: "5" } });
  fireEvent.change(screen.getByLabelText("ألواح استرنق 2"), { target: { value: "6" } });
  fireEvent.change(screen.getByLabelText("مدخل استرنق 2"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "اعتماد الاسترنقات" }));
  expect(onEdit.mock.calls[0]?.[0].find((l: {pvConnections?:unknown}) => l.pvConnections).pvConnections.map((c: {panels:number}) => c.panels)).toEqual([5,6]);
  expect(fake.buildSld).not.toHaveBeenCalled();
  expect(screen.queryByText("معاينة PDF")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "مخطط SLD" }));
  expect(await screen.findByRole("link", { name: "إشعار وتأكيد الطلب عبر واتساب" })).toBeVisible();
  // One save per system revision; prewarming must share that save with explicit requests.
  expect(ensure).toHaveBeenCalledTimes(2);
  expect(fake.prepare.mock.calls.filter(([input])=>input.data.kind==="sld")).toHaveLength(1);
  expect(fake.prepare).toHaveBeenCalledWith({data: {pw:"",quoteId:"updated-quote",kind:"sld",daily:100,loads:null}});
});
