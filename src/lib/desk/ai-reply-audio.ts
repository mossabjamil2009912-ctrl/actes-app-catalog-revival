import { ReplyAudioPlayer } from "@/lib/desk/reply-audio-player";
import { fetchWithQuoteSession } from "@/lib/desk/quote-session-transport";
import { isFixedQuestion, questionAudioKey, QUESTION_AUDIO_VERSION } from "@/lib/desk/question-audio-cache";

/** Shared browser playback for the selected AI voice; never use device synthesis. */
export function createAiReplyAudio(onPlaying: (value: boolean) => void, onError: (message: string) => void) {
  return new ReplyAudioPlayer({
    onPlaying, onError,
    generate: async (text) => {
      // Persist only public fixed questions on this browser, never private assistant answers.
      let cache: Cache | null = null;
      let key = "";
      if (isFixedQuestion(text) && typeof caches !== "undefined") {
        try {
          cache = await caches.open(`actes-question-audio-${QUESTION_AUDIO_VERSION}`);
          key = await questionAudioKey(text, window.location.origin);
          const saved = await cache.match(key);
          if (saved) return saved.blob();
        } catch { cache = null; }
      }
      const response = await fetchWithQuoteSession("/api/assistant-speech", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
          ? body.error : "تعذر تجهيز صوت الذكاء الاصطناعي؛ النص المكتوب متاح.";
        throw new Error(message);
      }
      const blob = await response.blob();
      if (cache && blob.size <= 4 * 1024 * 1024) {
        try {
          await cache.put(key, new Response(blob, { headers: { "content-type": blob.type } }));
          const keys = await cache.keys();
          for (const old of keys.slice(0, Math.max(0, keys.length - 48))) await cache.delete(old);
        } catch { /* Storage denial must not prevent playback. */ }
      }
      return blob;
    },
    playback: (blob) => {
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      let finish: () => void = () => {};
      const done = new Promise<void>((resolve, reject) => {
        let settled = false;
        const release = (error?: Error) => {
          if (settled) return;
          settled = true; audio.onended = null; audio.onerror = null;
          audio.pause(); audio.removeAttribute("src"); audio.load(); URL.revokeObjectURL(url);
          if (error) reject(error); else resolve();
        };
        finish = () => release();
        audio.onended = () => release();
        audio.onerror = () => release(new Error("تعذر تشغيل التسجيل؛ اضغط زر الصوت لإعادة تشغيله."));
        void audio.play().catch(() => release(new Error("اضغط زر الصوت للسماح بتشغيل التسجيل؛ النص المكتوب متاح.")));
      });
      return { done, stop: () => finish() };
    },
  });
}