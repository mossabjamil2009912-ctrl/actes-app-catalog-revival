import { speechSegments } from "@/lib/desk/assistant-audio";
import { pickMaleVoice, spokenText, waqf } from "@/lib/desk/speech-voice";

/** Use the browser's Arabic speech engine without requiring manual voice setup. */
export class DeviceReplyAudio {
  enabled = true;
  private epoch = 0;
  private release: (() => void) | null = null;
  constructor(private synth: SpeechSynthesis, private utterance: (text: string) => SpeechSynthesisUtterance,
    private onPlaying: (value: boolean) => void, private onError: (message: string) => void,
    private prepare?: (text: string) => Promise<string>) {}
  stop() { this.epoch++; this.release?.(); this.release = null; this.synth.cancel(); this.onPlaying(false); }
  setEnabled(value: boolean) { this.enabled = value; if (!value) this.stop(); }
  dispose() { this.stop(); }
  private async voice(epoch: number): Promise<SpeechSynthesisVoice | undefined> {
    const select = () => {
      const arabic = this.synth.getVoices().filter((v) => /^ar(?:[-_]|$)/i.test(v.lang));
      const preferred = [...arabic].sort((a, b) =>
        Number(b.localService) - Number(a.localService) || Number(b.default) - Number(a.default));
      return pickMaleVoice(preferred).voice;
    };
    const current = select();
    if (current) return current;
    return new Promise((resolve) => {
      let finished = false;
      const finish = (voice?: SpeechSynthesisVoice) => {
        if (finished) return; finished = true; clearTimeout(timer);
        this.synth.removeEventListener("voiceschanged", changed);
        if (this.release === cancel) this.release = null;
        resolve(voice);
      };
      const changed = () => { const found = select(); if (found) finish(found); };
      const cancel = () => finish();
      const timer = setTimeout(() => finish(), 2000);
      this.release = cancel;
      this.synth.addEventListener("voiceschanged", changed);
      changed();
      if (epoch !== this.epoch) finish();
    });
  }
  async play(text: string): Promise<void> {
    this.stop();
    if (!this.enabled || !text.trim()) return;
    const epoch = this.epoch;
    const voice = await this.voice(epoch);
    if (epoch !== this.epoch || !this.enabled) return;
    try {
      for (const segment of speechSegments(text)) {
        if (epoch !== this.epoch || !this.enabled) return;
        const pronounced = spokenText(segment);
        let ready = pronounced;
        if (this.prepare) {
          try { ready = waqf(await this.prepare(pronounced)); }
          catch { if (epoch === this.epoch) this.onError("تعذر ضبط التشكيل الآن؛ سأقرأ النص بصوت الجهاز."); }
        }
        if (epoch !== this.epoch || !this.enabled) return;
        await new Promise<void>((resolve, reject) => {
          const speech = this.utterance(ready);
          if (voice) speech.voice = voice;
          speech.lang = voice?.lang ?? "ar-SA"; speech.rate = 0.95;
          speech.pitch = pickMaleVoice(voice ? [voice] : []).pitch;
          let finished = false;
          const finish = (error?: Error) => {
            if (finished) return; finished = true; clearTimeout(timer);
            speech.onstart = null; speech.onend = null; speech.onerror = null;
            if (this.release === cancel) this.release = null;
            if (error) reject(error); else resolve();
          };
          const cancel = () => finish();
          const timer = setTimeout(() => { finish(new Error("لم يبدأ صوت الجهاز أو توقف؛ اضغط تشغيل الصوت مجدداً. الإجابة المكتوبة متاحة.")); this.synth.cancel(); }, 90000);
          this.release = cancel;
          speech.onstart = () => { if (epoch === this.epoch) this.onPlaying(true); };
          speech.onend = () => finish();
          speech.onerror = () => finish(new Error("تعذر تشغيل صوت الجهاز؛ اضغط تشغيل الصوت مجدداً للسماح بالصوت. الإجابة المكتوبة متاحة."));
          try { this.synth.speak(speech); } catch { finish(new Error("تعذر تشغيل صوت الجهاز؛ الإجابة المكتوبة متاحة.")); }
        });
      }
    } catch (e) { if (epoch === this.epoch) this.onError(e instanceof Error ? e.message : "تعذر تشغيل الصوت."); }
    finally { if (epoch === this.epoch) this.onPlaying(false); }
  }
}
