import { afterEach, expect, it, vi } from "vitest";
import { DeviceReplyAudio } from "@/lib/desk/device-reply-audio";
function setup(voices = [{ name: "Arabic", lang: "ar-SA", localService: true }]) {
  const events = new EventTarget();
  const synth = { getVoices: vi.fn(() => voices as SpeechSynthesisVoice[]), cancel: vi.fn(),
    speak: vi.fn((u: SpeechSynthesisUtterance) => { u.onstart?.(new Event("start") as SpeechSynthesisEvent); u.onend?.(new Event("end") as SpeechSynthesisEvent); }),
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) };
  const onPlaying = vi.fn(), onError = vi.fn();
  const audio = new DeviceReplyAudio(synth as unknown as SpeechSynthesis, (text) => ({ text } as SpeechSynthesisUtterance), onPlaying, onError);
  return { synth, events, audio, onPlaying, onError };
}
afterEach(() => vi.useRealTimers());
it("reads Arabic automatically with a local voice and preserves numbers/codes", async () => {
  const p = setup(); await p.audio.play("فاتورتك 60000 ريال، والكود F018");
  expect(p.audio.enabled).toBe(true); expect(p.synth.speak).toHaveBeenCalledOnce();
  expect(p.synth.speak.mock.calls[0]?.[0]).toMatchObject({ lang: "ar-SA", text: "فاتورتك 60000 ريال، والكود F018", voice: { localService: true } });
  expect(p.onPlaying).toHaveBeenCalledWith(true); expect(p.onError).not.toHaveBeenCalled();
});
it("mute cancels active speech and skips future replies until enabled", async () => {
  const p = setup(); p.synth.speak.mockImplementation(() => {});
  const task = p.audio.play("أول جواب"); await vi.waitFor(() => expect(p.synth.speak).toHaveBeenCalledOnce());
  p.audio.setEnabled(false); await task; await p.audio.play("التالي"); expect(p.synth.speak).toHaveBeenCalledOnce();
  p.synth.speak.mockImplementation((u) => u.onend?.(new Event("end") as SpeechSynthesisEvent));
  p.audio.setEnabled(true); await p.audio.play("بعد التشغيل"); expect(p.synth.speak).toHaveBeenCalledTimes(2);
});
it("waits for late voice discovery, but Stop prevents stale playback", async () => {
  const p = setup([]); const task = p.audio.play("قديم"); p.audio.stop();
  p.synth.getVoices.mockReturnValue([{ lang: "ar-YE", localService: true } as SpeechSynthesisVoice]);
  p.events.dispatchEvent(new Event("voiceschanged")); await task; expect(p.synth.speak).not.toHaveBeenCalled();
});
it("accepts an Arabic voice delivered asynchronously", async () => {
  const p = setup([]); const task = p.audio.play("جواب");
  p.synth.getVoices.mockReturnValue([{ lang: "ar-YE", localService: true } as SpeechSynthesisVoice]);
  p.events.dispatchEvent(new Event("voiceschanged")); await task; expect(p.synth.speak).toHaveBeenCalledOnce();
});
it("uses a browser-provided Arabic voice without requiring a local download", async () => {
  const p = setup([{ name: "Arabic", lang: "ar-SA", localService: false }, { name: "English", lang: "en-US", localService: true }]);
  await p.audio.play("جواب");
  expect(p.synth.speak.mock.calls[0]?.[0]).toMatchObject({ lang: "ar-SA", voice: { localService: false } });
  expect(p.onError).not.toHaveBeenCalled();
});
it("asks the browser to speak Arabic when no Arabic voice is listed", async () => {
  vi.useFakeTimers(); const p = setup([{ name: "English", lang: "en-US", localService: true }]);
  const task = p.audio.play("جواب"); await vi.advanceTimersByTimeAsync(2000); await task;
  expect(p.synth.speak).toHaveBeenCalledOnce();
  expect(p.synth.speak.mock.calls[0]?.[0]).toMatchObject({ lang: "ar-SA", text: "جوابْ" });
  expect(p.synth.speak.mock.calls[0]?.[0].voice).toBeUndefined();
  expect(p.onError).not.toHaveBeenCalled();
});
it("prefers local Arabic when both browser and local Arabic voices exist", async () => {
  const p = setup([{ name: "Arabic", lang: "ar-SA", localService: false }, { name: "Arabic", lang: "ar-YE", localService: true }]);
  await p.audio.play("جواب");
  expect(p.synth.speak.mock.calls[0]?.[0]).toMatchObject({ lang: "ar-YE", voice: { localService: true } });
});
it("close stops remaining segments and releases the pending speech", async () => {
  const p = setup(); p.synth.speak.mockImplementation(() => {});
  const task = p.audio.play("توضيح ".repeat(200)); await vi.waitFor(() => expect(p.synth.speak).toHaveBeenCalledOnce());
  p.audio.dispose(); await task; expect(p.synth.speak).toHaveBeenCalledOnce(); expect(p.onPlaying).toHaveBeenLastCalledWith(false);
});
it("uses the male Arabic voice even when a female local voice is first", async () => {
  const p = setup([{ name: "Laila", lang: "ar-SA", localService: true }, { name: "Tarik", lang: "ar-SA", localService: false }]);
  await p.audio.play("جواب");
  expect(p.synth.speak.mock.calls[0]?.[0]).toMatchObject({ voice: { name: "Tarik" }, pitch: 0.95 });
});
it("lowers the pitch when the device provides only a female Arabic voice", async () => {
  const p = setup([{ name: "Laila", lang: "ar-SA", localService: true }]);
  await p.audio.play("جواب");
  expect(p.synth.speak.mock.calls[0]?.[0]).toMatchObject({ voice: { name: "Laila" }, pitch: 0.75 });
});
it("passes vocalized text with sentence-final sukun to the actual speech engine", async () => {
  const p = setup();
  const prepare = vi.fn(async () => "هَذَا جَوَابٌ. هَلْ هُوَ وَاضِحٌ؟");
  const audio = new DeviceReplyAudio(p.synth as unknown as SpeechSynthesis, (text) => ({ text } as SpeechSynthesisUtterance), p.onPlaying, p.onError, prepare);
  await audio.play("هذا جواب. هل هو واضح؟");
  expect(prepare).toHaveBeenCalledOnce();
  expect(p.synth.speak.mock.calls[0]?.[0].text).toBe("هَذَا جَوَابْ. هَلْ هُوَ وَاضِحْ؟");
});
it("does not speak an in-flight vocalization after closing", async () => {
  const p = setup(); let finish: (text: string) => void = () => {};
  const prepare = vi.fn(() => new Promise<string>(resolve => { finish = resolve; }));
  const audio = new DeviceReplyAudio(p.synth as unknown as SpeechSynthesis, (text) => ({ text } as SpeechSynthesisUtterance), p.onPlaying, p.onError, prepare);
  const task = audio.play("جواب"); await vi.waitFor(() => expect(prepare).toHaveBeenCalledOnce());
  audio.stop(); finish("جَوَابٌ"); await task;
  expect(p.synth.speak).not.toHaveBeenCalled();
});
