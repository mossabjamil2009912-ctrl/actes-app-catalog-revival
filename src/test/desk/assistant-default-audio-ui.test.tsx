import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const fake = vi.hoisted(() => ({ speak: vi.fn(), stop: vi.fn(), talk: vi.fn(), fetch: vi.fn(), catalog: vi.fn(), mute: vi.fn(), convert: vi.fn(), discard: vi.fn(), take: null as { blob: Blob; url: string; seconds: number } | null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/desk/assistant-quote.functions", () => ({ talkQuote: fake.talk }));
vi.mock("@/lib/desk/assistant-documents.functions", () => ({ prepareAssistantDocument: vi.fn(), downloadAssistantDocument: vi.fn(), finishAssistantDocument: vi.fn() }));
vi.mock("@/lib/desk/catalogs.functions", () => ({ findCatalogFile: fake.catalog }));
vi.mock("@/lib/desk/quote-session-transport", () => ({ fetchWithQuoteSession: fake.fetch }));
vi.mock("@/lib/desk/use-back-layer", () => ({ useBackLayer: vi.fn() }));
vi.mock("@/lib/desk/hooks/use-assistant-voice", () => ({ useAssistantVoice: () => ({ muted: false, playing: false, audioError: "", stop: fake.stop, speak: fake.speak, toggleMute: fake.mute, enableAndPlay: vi.fn(), recording: false, seconds: 0, take: fake.take, converting: false, recordError: "", startRecording: vi.fn(), finishRecording: vi.fn(), cancelRecording: vi.fn(), discard: fake.discard, convert: fake.convert, close: vi.fn() }) }));
vi.mock("@/components/desk/PdfView", () => ({ PdfView: () => <div>معاينة PDF</div> }));
import { CatalogAssistant } from "@/components/desk/catalogs/CatalogAssistant";
import { CustomerQuestionVoice, CustomerQuestionVoiceProvider } from "@/components/desk/CustomerQuestionVoice";
const shared = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), enabled: vi.fn() }));
vi.mock("@/lib/desk/ai-reply-audio", () => ({ createAiReplyAudio: () => ({ play: shared.play, stop: shared.stop, dispose: shared.stop, setEnabled: shared.enabled }) }));
beforeEach(() => { vi.clearAllMocks(); fake.take = null; Element.prototype.scrollIntoView = vi.fn(); fake.catalog.mockResolvedValue(null); fake.fetch.mockResolvedValue(new Response("إجابة محادثة تجريبية")); });
afterEach(cleanup);
function mount(customer = false) { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><CatalogAssistant customer={customer} /></QueryClientProvider>); fireEvent.click(screen.getByRole("button", { name: "المساعد الذكي" })); }
function send(text: string) { fireEvent.change(screen.getByPlaceholderText("اكتب سؤالك…"), { target: { value: text } }); fireEvent.click(screen.getByRole("button", { name: "إرسال" })); }
const outcome = (terminal: boolean, handled = true) => ({ token: "test-token", handled, reply: terminal ? "عرض منظومتك جاهز" : "ما فاتورتك الشهرية؟", result: { step: { id: terminal ? "result" : "bill", title: "الفاتورة", terminal, options: [], fields: [] }, state: { answers: [] } }, draft: {} });
it("reads a completed written general answer once and presents stop, not Listen", async () => { mount(); send("ما مواصفات Enphase IQ8M؟"); await waitFor(() => expect(fake.speak).toHaveBeenCalledWith("إجابة محادثة تجريبية")); expect(fake.speak).toHaveBeenCalledOnce(); expect(screen.getByRole("button", { name: "إيقاف الصوت" })).toBeVisible(); expect(screen.queryByRole("button", { name: "استماع" })).toBeNull(); });
it.each([true, false])("reads quote completion/next question automatically (terminal=%s)", async (terminal) => { fake.talk.mockResolvedValue(outcome(terminal)); mount(); send("أريد منظومة"); await waitFor(() => expect(fake.speak).toHaveBeenCalledWith(terminal ? "عرض منظومتك جاهز" : "ما فاتورتك الشهرية؟")); expect(fake.speak).toHaveBeenCalledOnce(); });
it("routes fault code questions away from quote and file lookup and reads the answer", async () => { mount(); send("كود 23 في سوليس"); await waitFor(() => expect(fake.speak).toHaveBeenCalledWith("إجابة محادثة تجريبية")); expect(fake.talk).not.toHaveBeenCalled(); expect(fake.catalog).not.toHaveBeenCalled(); });
it("reads side questions after a quote without replaying the old reply", async () => { fake.talk.mockResolvedValueOnce(outcome(true)).mockResolvedValueOnce(outcome(false, false)); mount(); send("أريد منظومة"); await waitFor(() => expect(fake.speak).toHaveBeenCalledOnce()); send("ليش سألت عن الفاتورة؟"); await waitFor(() => expect(fake.speak).toHaveBeenCalledTimes(2)); expect(fake.speak.mock.calls[1]?.[0]).toBe("إجابة محادثة تجريبية"); });
it("mutes through the header icon without a footer voice notice", () => {
  mount();
  const mute = screen.getByRole("button", { name: "إيقاف الصوت" });
  const close = screen.getByRole("button", { name: "إغلاق المساعد" });
  expect(mute.parentElement).toBe(close.parentElement);
  fireEvent.click(mute);
  expect(fake.mute).toHaveBeenCalledOnce();
  expect(mute).toHaveTextContent("");
  expect(screen.queryByText("القراءة بصوت جهازك العربي، دون رصيد Lovable.")).toBeNull();
});
it("customer product price questions return the policy immediately without retrieval", async () => {
  mount(true); send("كم سعر سوليس 50؟");
  expect(await screen.findByText(/أسعار المنتجات الفردية غير متاحة/)).toBeVisible();
  expect(fake.catalog).not.toHaveBeenCalled();
  expect(fake.talk).not.toHaveBeenCalled();
  expect(fake.fetch).not.toHaveBeenCalled();
});
it("automatically sends a completed recording exactly once without another tap", async () => {
  fake.take = { blob: new Blob(["recording"]), url: "blob:test", seconds: 2 };
  fake.convert.mockResolvedValue({ text: "ما مواصفات Enphase IQ8M؟", unclear: false });
  mount();
  await waitFor(() => expect(fake.fetch).toHaveBeenCalledOnce());
  expect(fake.convert).toHaveBeenCalledOnce();
  expect(screen.getByText("ما مواصفات Enphase IQ8M؟")).toBeVisible();
  expect(screen.queryByRole("button", { name: /^إرسال التسجيل$/ })).toBeNull();
});
it("keeps an unclear number for review instead of sending it automatically", async () => {
  fake.take = { blob: new Blob(["recording"]), url: "blob:test", seconds: 2 };
  fake.convert.mockResolvedValue({ text: "استهلاكي رقم غير واضح ريال", unclear: true });
  mount();
  await waitFor(() => expect(screen.getByPlaceholderText("اكتب سؤالك…")).toHaveValue("استهلاكي رقم غير واضح ريال"));
  expect(fake.talk).not.toHaveBeenCalled(); expect(fake.fetch).not.toHaveBeenCalled();
});

it("sends a consumption statement directly to the quote path and shows the ratio buttons", async () => {
  const r = outcome(false);
  fake.talk.mockResolvedValue({ ...r, reply: "كم نسبة استخدامك بالليل؟", result: { ...r.result, step: { ...r.result.step, id: "night", options: [{ id: "50", label: "50% بالليل" }, { id: "70", label: "70% بالليل" }] } } });
  mount(); send("مستهلك 30 ألف ريال شهرياً");
  expect(await screen.findByRole("button", { name: "50% بالليل" })).toBeVisible();
  expect(screen.getByRole("button", { name: "70% بالليل" })).toBeVisible();
  expect(fake.talk.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ data: expect.objectContaining({ text: "مستهلك 30 ألف ريال شهرياً" }) }));
  expect(fake.fetch).not.toHaveBeenCalled();
});

it("reads the customer assistant entry and quote question with available options, and shares mute", async () => {
  shared.play.mockClear(); shared.stop.mockClear();
  const result = outcome(false);
  fake.talk.mockResolvedValue({ ...result, result: { ...result.result, step: { ...result.result.step, options: [
    { id: "bill", label: "فاتورة شهرية", description: "شرح طويل لا يُنطق" },
    { id: "disabled", label: "خيار غير متاح", disabled: true },
    { id: "continue", label: "متابعة" },
  ] } } });
  render(<QueryClientProvider client={new QueryClient()}><CustomerQuestionVoiceProvider>
    <CustomerQuestionVoice question="ما استهلاكك؟" /><CatalogAssistant customer />
  </CustomerQuestionVoiceProvider></QueryClientProvider>);
  await waitFor(() => expect(shared.play).toHaveBeenCalledWith("ما استهلاكك؟"));
  fireEvent.click(screen.getByRole("button", { name: "المساعد الذكي" }));
  await waitFor(() => expect(shared.play).toHaveBeenCalledWith("كيف يمكنني مساعدتك؟"));
  send("أريد منظومة");
  await waitFor(() => expect(shared.play).toHaveBeenCalledWith("الفاتورة\nفاتورة شهرية."));
  expect(shared.play.mock.calls.flat().join(" ")).not.toContain("شرح طويل لا يُنطق");
  expect(shared.play.mock.calls.flat().join(" ")).not.toContain("خيار غير متاح");
  expect(shared.play).not.toHaveBeenCalledWith("ما فاتورتك الشهرية؟");
  fireEvent.click(screen.getByRole("button", { name: "إيقاف الصوت" }));
  fireEvent.click(screen.getByRole("button", { name: "إغلاق المساعد" }));
  expect(screen.getByRole("button", { name: "تشغيل صوت الأسئلة" })).toHaveAttribute("aria-pressed", "true");
  expect(fake.speak).not.toHaveBeenCalled();
});
