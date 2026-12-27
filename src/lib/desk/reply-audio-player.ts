import { speechSegments } from "@/lib/desk/assistant-audio";

type Playback = { done: Promise<void>; stop: () => void };
type Dependencies = {
  generate: (text: string) => Promise<Blob>;
  playback: (blob: Blob) => Playback;
  onPlaying: (playing: boolean) => void;
  onError: (message: string) => void;
};
/** Browser-owned playback: only the current question plays, without waiting for stale generation. */
export class ReplyAudioPlayer {
  enabled = true;
  private epoch = 0;
  private active: Playback | null = null;
  private cache = new Map<string, Blob>();
  private pending = new Map<string, Promise<Blob>>();
  private failures = new Map<string, unknown>();
  private blocked = false;
  constructor(private deps: Dependencies) {}
  stop() { this.epoch++; this.active?.stop(); this.active = null; this.deps.onPlaying(false); }
  setEnabled(value: boolean) { this.enabled = value; this.blocked = false; this.failures.clear(); if (!value) this.stop(); }
  dispose() { this.stop(); this.cache.clear(); }
  private recording(text: string): Promise<Blob> {
    const blob = this.cache.get(text);
    if (blob) return Promise.resolve(blob);
    if (this.failures.has(text)) return Promise.reject(this.failures.get(text));
    const existing = this.pending.get(text);
    if (existing) return existing;
    const job = this.deps.generate(text).then((value) => {
      if (this.cache.size >= 48) this.cache.delete(this.cache.keys().next().value ?? "");
      this.cache.set(text, value);
      return value;
    }).catch((error: unknown) => {this.failures.set(text,error);throw error;}).finally(() => this.pending.delete(text));
    this.pending.set(text, job);
    return job;
  }
  /** Warm only a bounded set of next questions, without speaking or changing mute. */
  async preload(texts: readonly string[]) {
    if (!this.enabled || this.blocked) return;
    for (const text of [...new Set(texts)].slice(0, 3)) {
      if (!this.enabled || this.blocked) return;
      for (const segment of speechSegments(text)) {
        try { await this.recording(segment); } catch { return; }
      }
    }
  }
  play(text: string): Promise<void> {
    this.stop();
    if (!this.enabled || this.blocked) return Promise.resolve();
    const epoch = this.epoch;
    return (async () => {
      if (epoch !== this.epoch || !this.enabled) return;
      this.deps.onPlaying(true);
      let generating = false;
      try {
        for (const segment of speechSegments(text)) {
          if (epoch !== this.epoch || !this.enabled) return;
          generating = true;
          const blob = await this.recording(segment);
          generating = false;
          if (epoch !== this.epoch || !this.enabled) return;
          const playback = this.deps.playback(blob);
          this.active = playback;
          await playback.done;
          if (this.active === playback) this.active = null;
        }
      } catch (e) {
        if (epoch === this.epoch) {
          // Provider failures pause new billing until explicit retry. Browser
          // playback denial must not silence every following customer screen.
          this.blocked = generating;
          this.deps.onError(e instanceof Error ? e.message : "تعذر تشغيل الصوت؛ الإجابة المكتوبة متاحة.");
        }
      } finally { if (epoch === this.epoch) this.deps.onPlaying(false); }
    })();
  }
}
