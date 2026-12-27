import { useEffect, useRef, useState } from "react";
import { createAiReplyAudio } from "@/lib/desk/ai-reply-audio";
import type { ReplyAudioPlayer } from "@/lib/desk/reply-audio-player";
import { MAX_RECORDING_BYTES, MAX_RECORDING_SECONDS, recordingError, transcriptSchema } from "@/lib/desk/assistant-audio";
import { fetchWithQuoteSession } from "@/lib/desk/quote-session-transport";

export function useAssistantVoice() {
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const player = useRef<ReplyAudioPlayer | null>(null);
  function getPlayer() {
    if (!player.current) {
      player.current = createAiReplyAudio(setPlaying, setAudioError);
    }
    return player.current;
  }
  const stop = () => player.current?.stop();
  function toggleMute() {
    const value = !muted;
    setMuted(value); setAudioError(""); getPlayer()?.setEnabled(!value);
  }
  function enableAndPlay(text: string) { setMuted(false); setAudioError(""); const audio = getPlayer(); audio?.setEnabled(true); void audio?.play(text); }
  function speak(text: string) { if (!muted) { setAudioError(""); void getPlayer()?.play(text); } }

  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [take, setTake] = useState<{ blob: Blob; url: string; seconds: number } | null>(null);
  const [converting, setConverting] = useState(false);
  const [recordError, setRecordError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const tracks = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const takeRef = useRef<typeof take>(null);
  const version = useRef(0);
  const requesting = useRef(false);
  const analyserContext = useRef<AudioContext | null>(null);
  function release() { if (timer.current) clearInterval(timer.current); timer.current = null; tracks.current?.getTracks().forEach((t) => t.stop()); tracks.current = null; if (analyserContext.current) void analyserContext.current.close(); analyserContext.current = null; }
  function discard() { if (takeRef.current) URL.revokeObjectURL(takeRef.current.url); takeRef.current = null; setTake(null); }
  function cancelRecording() { version.current++; const r = recorder.current; recorder.current = null; if (r?.state === "recording") r.stop(); release(); discard(); setRecording(false); setConverting(false); requesting.current = false; }
  function finishRecording() { if (recorder.current?.state === "recording") recorder.current.stop(); release(); setRecording(false); }
  async function startRecording() {
    if (requesting.current || recording || converting) return;
    stop(); discard(); setRecordError("");
    requesting.current = true;
    const at = ++version.current;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("التسجيل غير مدعوم هنا؛ جرّب Chrome أو Safari حديثاً، أو اكتب سؤالك.");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (at !== version.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      tracks.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      // Manual finish still works if this browser cannot monitor silence.
      let analyser: AnalyserNode | undefined;
      let samples: Uint8Array<ArrayBuffer> | undefined;
      try {
        const context = new AudioContext(); analyserContext.current = context;
        analyser = context.createAnalyser(); analyser.fftSize = 1024;
        context.createMediaStreamSource(stream).connect(analyser);
        samples = new Uint8Array(analyser.fftSize);
      } catch { /* Recording remains available without silence detection. */ }
      recorder.current = r;
      const chunks: Blob[] = []; let size = 0; const start = Date.now();
      r.ondataavailable = (event) => { if (event.data.size) { chunks.push(event.data); size += event.data.size; if (size > MAX_RECORDING_BYTES && r.state === "recording") r.stop(); } };
      r.onerror = () => { if (at !== version.current) return; cancelRecording(); setRecordError("تعذر إكمال التسجيل؛ سجّل سؤالك مجدداً."); };
      r.onstop = () => {
        release(); if (at !== version.current) return;
        recorder.current = null; setRecording(false);
        const blob = new Blob(chunks, { type: r.mimeType });
        const error = recordingError(blob.size, blob.type);
        if (error) { setRecordError(error); return; }
        const result = { blob, url: URL.createObjectURL(blob), seconds: Math.min(90, Math.max(0.1, (Date.now() - start) / 1000)) };
        takeRef.current = result; setTake(result);
      };
      r.start(500); setSeconds(0); setRecording(true);
      let spoke = false, lastSpeech = start;
      timer.current = setInterval(() => {
        const now = Date.now();
        const elapsed = Math.floor((now - start) / 1000); setSeconds(elapsed);
        if (analyser && samples) {
          analyser.getByteTimeDomainData(samples);
          const rms = Math.sqrt(samples.reduce((sum, v) => sum + (v - 128) ** 2, 0) / samples.length);
          if (rms > 4) { spoke = true; lastSpeech = now; }
        }
        if ((spoke && now - lastSpeech >= 1500) || (!spoke && analyser && elapsed >= 10) || elapsed >= MAX_RECORDING_SECONDS) finishRecording();
      }, 250);
    } catch (e) {
      if (at !== version.current) return;
      release(); setRecording(false);
      setRecordError(e instanceof DOMException && e.name === "NotAllowedError" ? "الميكروفون محظور؛ اسمح به من إعدادات الموقع أو اكتب سؤالك." : e instanceof Error ? e.message : "تعذر بدء التسجيل.");
    } finally { if (at === version.current) requesting.current = false; }
  }
  async function convert() {
    if (!takeRef.current || requesting.current || converting) return null;
    const current = takeRef.current; const at = version.current;
    setConverting(true); setRecordError(""); requesting.current = true;
    try {
      const response = await fetchWithQuoteSession("/api/assistant-transcribe", { method: "POST", headers: { "content-type": current.blob.type, "x-recording-seconds": String(current.seconds) }, body: current.blob });
      const body: unknown = await response.json();
      if (at !== version.current) return null;
      if (!response.ok) { const error = body as { error?: string }; throw new Error(error.error ?? "تعذر فهم التسجيل؛ يمكنك المحاولة مجدداً."); }
      return transcriptSchema.parse(body);
    } catch (e) { if (at === version.current) setRecordError(e instanceof Error ? e.message : "تعذر فهم التسجيل."); return null; }
    finally { if (at === version.current) { setConverting(false); requesting.current = false; } }
  }
  function close() { player.current?.dispose(); cancelRecording(); setAudioError(""); setRecordError(""); }
  useEffect(() => () => { player.current?.dispose(); version.current++; if (recorder.current?.state === "recording") recorder.current.stop(); release(); if (takeRef.current) URL.revokeObjectURL(takeRef.current.url); }, []);
  return { muted, playing, audioError, stop, toggleMute, enableAndPlay, speak, recording, seconds, take, converting, recordError, startRecording, finishRecording, cancelRecording, discard, convert, close };
}
