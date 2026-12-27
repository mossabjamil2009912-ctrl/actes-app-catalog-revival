import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ gemini: vi.fn(), remote: vi.fn(), knowledge: vi.fn() }));
vi.mock("@/lib/desk/gemini.server", () => ({ streamGemini: mock.gemini, AiError: class extends Error {} }));
vi.mock("@/lib/desk/catalog-remote.server", () => ({ remoteProductContext: mock.remote, libraryOrigin: () => "https://app.test" }));
vi.mock("@/lib/desk/assistant-knowledge.server", () => ({ assistantKnowledge: mock.knowledge }));
import { streamAnswer } from "@/lib/desk/catalog-assistant.server";

const staff = { admin: true, phone: null, teamId: null };
const history = [
  { role: "user" as const, content: "أريد منظومة للبيت" },
  { role: "assistant" as const, content: "كم فاتورتك الشهرية؟" },
  { role: "user" as const, content: "مواصفات انفرتر سوليس 50" },
];
const profile = { catalog_id: "11111111-1111-4111-8111-111111111111", title: "Solis 50K", specs: [{ model: "S5-GC50K", key_specs: "50kW, 4 MPPT" }] };

beforeEach(() => {
  mock.gemini.mockReset().mockImplementation(async function* () { yield "ok"; });
  mock.remote.mockReset();
  mock.knowledge.mockReset().mockResolvedValue("GUIDE-MARKER-7421");
});

describe("assistant keeps the conversation and app guide", () => {
  it("answers a product question from the approved library with the full conversation and no web search", async () => {
    mock.remote.mockResolvedValue({ profiles: [profile], pages: [], unavailable: false });
    await new Response(await streamAnswer(history, staff)).text();
    const call = mock.gemini.mock.calls[0]?.[0];
    expect(call.webSearch).toBe(false);
    expect(call.messages).toEqual(history);
    expect(call.instructions).toContain("GUIDE-MARKER-7421");
    expect(call.instructions).toContain("50kW, 4 MPPT");
  });
  it("searches the web without private context only when the approved library has nothing", async () => {
    mock.remote.mockResolvedValue({ profiles: [], pages: [], unavailable: false });
    await new Response(await streamAnswer(history, staff)).text();
    const call = mock.gemini.mock.calls[0]?.[0];
    expect(call.webSearch).toBe(true);
    expect(call.messages).toEqual([history[2]]);
    expect(call.instructions).not.toContain("GUIDE-MARKER-7421");
    expect(mock.knowledge).not.toHaveBeenCalled();
  });
  it("puts brevity first in the conversation rules", async () => {
    mock.remote.mockResolvedValue({ profiles: [], pages: [], unavailable: false });
    await new Response(await streamAnswer([{ role: "user", content: "أريد نصيحتك للمنزل" }], staff)).text();
    const instructions: string = mock.gemini.mock.calls[0]?.[0].instructions;
    expect(instructions).toContain("تكمل قواعد الاختصار أعلاه ولا تلغيها");
    expect(instructions).not.toContain("لها الأولوية على قواعد الاختصار");
    expect(mock.gemini.mock.calls[0]?.[0].webSearch).toBe(false);
  });
});
