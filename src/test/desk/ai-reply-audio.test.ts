import { afterEach, expect, it, vi } from "vitest";
import { createAiReplyAudio } from "@/lib/desk/ai-reply-audio";

const { fetchAudio } = vi.hoisted(() => ({ fetchAudio: vi.fn() }));
vi.mock("@/lib/desk/quote-session-transport", () => ({ fetchWithQuoteSession: fetchAudio }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); fetchAudio.mockReset(); });

it("plays AI recording bytes without device synthesis and reuses the recording on replay", async () => {
  const play = vi.fn(), pause = vi.fn(), revoke = vi.fn();
  vi.stubGlobal("URL", { createObjectURL: () => "blob:ai-voice", revokeObjectURL: revoke });
  vi.stubGlobal("Audio", class {
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    play() { play(); queueMicrotask(() => this.onended?.()); return Promise.resolve(); }
    pause = pause; removeAttribute() {} load() {}
  });
  const synth = vi.fn(); vi.stubGlobal("speechSynthesis", { speak: synth });
  fetchAudio.mockImplementation(async () => new Response(new Blob(["AI recording"], { type: "audio/wav" })));
  const player = createAiReplyAudio(vi.fn(), vi.fn());
  await player.play("كم استهلاكك؟"); await player.play("كم استهلاكك؟");
  expect(fetchAudio).toHaveBeenCalledOnce(); expect(play).toHaveBeenCalledTimes(2);
  expect(fetchAudio.mock.calls[0]?.[0]).toBe("/api/assistant-speech");
  expect(JSON.parse(fetchAudio.mock.calls[0]?.[1].body)).toEqual({ text: "كم استهلاكك؟" });
  expect(synth).not.toHaveBeenCalled(); expect(revoke).toHaveBeenCalledTimes(2);
});

it("keeps text and reports failed AI generation without falling back or repeatedly billing", async () => {
  const synth = vi.fn(); vi.stubGlobal("speechSynthesis", { speak: synth });
  fetchAudio.mockResolvedValue(new Response(JSON.stringify({ error: "الصوت غير متاح الآن" }), { status: 503 }));
  const onError = vi.fn(); const player = createAiReplyAudio(vi.fn(), onError);
  await player.play("جواب"); await player.play("التالي");
  expect(fetchAudio).toHaveBeenCalledOnce(); expect(onError).toHaveBeenCalledWith("الصوت غير متاح الآن");
  expect(synth).not.toHaveBeenCalled();
});