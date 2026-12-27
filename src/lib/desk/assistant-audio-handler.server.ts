import { AiError } from "@/lib/desk/gemini.server";
import { MAX_RECORDING_BYTES, speechRequestSchema } from "@/lib/desk/assistant-audio";
import { generateAssistantSpeech, transcribeRecording } from "@/lib/desk/assistant-audio.server";
import { isFixedQuestion, questionAudioKey } from "@/lib/desk/question-audio-cache";

/** App-owned endpoints: browser same-origin requests only; never read private application data. */
export async function handleAssistantAudio(request: Request, kind: "speech" | "transcribe") {
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("sec-fetch-site") !== "same-origin") return new Response("Forbidden", { status: 403 });
  const maximum = kind === "speech" ? 5000 : MAX_RECORDING_BYTES + 4096;
  if (Number(request.headers.get("content-length") ?? 0) > maximum) return new Response("Too large", { status: 413 });
  try {
    // Bound real bytes even when Content-Length is absent or misleading.
    const reader = request.body?.getReader();
    if (!reader) return new Response("Empty", { status: 400 });
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break;
      length += value.byteLength; if (length > maximum) { await reader.cancel(); return new Response("Too large", { status: 413 }); } chunks.push(value);
    }
    const bytes = new Uint8Array(length); let at = 0;
    for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
    if (kind === "speech") {
      const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
      const input = speechRequestSchema.safeParse(body);
      if (!input.success) return Response.json({ error: "نص الصوت غير صالح." }, { status: 400 });
      if (typeof body === "object" && body !== null && "format" in body && body.format === "vocalized") {
        const { vocalizeAssistantText } = await import("@/lib/desk/assistant-audio.server");
        return Response.json({ text: await vocalizeAssistantText(input.data.text) }, { headers: { "cache-control": "private, no-store" } });
      }
      // Worker HTTP cache stores only allowlisted public UI speech. No request-private state in memory.
      const cache = typeof caches === "undefined" ? undefined : (caches as CacheStorage & { default?: Cache }).default;
      const key = cache && isFixedQuestion(input.data.text) ? await questionAudioKey(input.data.text, new URL(request.url).origin) : null;
      if (cache && key) {
        try {
          const saved = await cache.match(key);
          if (saved) return new Response(saved.body, { headers: { "content-type": saved.headers.get("content-type") ?? "audio/wav", "cache-control": "private, no-store" } });
        } catch { /* Cache availability must not block speech. */ }
      }
      const audio = await generateAssistantSpeech(input.data.text);
      if (!cache || !key || !audio.ok) return audio;
      const blob = await audio.blob();
      if (blob.size <= 4 * 1024 * 1024) {
        try { await cache.put(key, new Response(blob, { headers: { "content-type": blob.type, "cache-control": "public, max-age=604800" } })); } catch { /* Play the generated result even if caching fails. */ }
      }
      return new Response(blob, { headers: { "content-type": blob.type, "cache-control": "private, no-store" } });
    }
    const duration = Number(request.headers.get("x-recording-seconds"));
    if (!Number.isFinite(duration) || duration <= 0 || duration > 90) return Response.json({ error: "مدة التسجيل غير صالحة." }, { status: 400 });
    const file = new File([bytes], "question", { type: request.headers.get("content-type") ?? "" });
    return Response.json(await transcribeRecording(file), { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof AiError ? e.message : "تعذر إكمال طلب الصوت؛ النص متاح." }, { status: e instanceof AiError ? e.status : 400, headers: { "cache-control": "private, no-store" } });
  }
}
