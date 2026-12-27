import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAssistantVoice } from "@/lib/desk/hooks/use-assistant-voice";

const fake = vi.hoisted(() => ({ loud: false, fetch: vi.fn(), stop: vi.fn(), close: vi.fn() }));
vi.mock("@/lib/desk/quote-session-transport", () => ({ fetchWithQuoteSession: fake.fetch }));
class Recorder {
  static isTypeSupported() { return true; }
  state = "inactive";
  mimeType = "audio/webm";
  onstop?: () => void;
  ondataavailable?: (event: { data: Blob }) => void;
  onerror?: () => void;
  start() { this.state = "recording"; }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob([new Uint8Array(2048)], { type: this.mimeType }) });
    this.onstop?.();
  }
}
beforeEach(() => {
  vi.useFakeTimers(); fake.loud = false; vi.clearAllMocks();
  vi.stubGlobal("MediaRecorder", Recorder);
  vi.stubGlobal("AudioContext", class {
    createAnalyser() { return { fftSize: 1024, getByteTimeDomainData: (data: Uint8Array) => data.fill(fake.loud ? 150 : 128) }; }
    createMediaStreamSource() { return { connect: vi.fn() }; }
    close() { fake.close(); return Promise.resolve(); }
  });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: fake.stop }] })) } });
  vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:test"), revokeObjectURL: vi.fn() });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
it("finishes after 1.5 seconds of silence following speech", async () => {
  const { result } = renderHook(() => useAssistantVoice());
  await act(() => result.current.startRecording());
  fake.loud = true;
  await act(() => vi.advanceTimersByTimeAsync(500));
  fake.loud = false;
  await act(() => vi.advanceTimersByTimeAsync(1250));
  expect(result.current.recording).toBe(true);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current.recording).toBe(false);
  expect(result.current.take?.blob.size).toBe(2048);
  expect(fake.stop).toHaveBeenCalled(); expect(fake.close).toHaveBeenCalledOnce();
});
it("manual finish creates a take and double finish is harmless", async () => {
  const { result } = renderHook(() => useAssistantVoice());
  await act(() => result.current.startRecording());
  act(() => { result.current.finishRecording(); result.current.finishRecording(); });
  expect(result.current.take?.blob.size).toBe(2048);
});
it("cancel discards the recording instead of producing an automatic take", async () => {
  const { result } = renderHook(() => useAssistantVoice());
  await act(() => result.current.startRecording());
  act(() => result.current.cancelRecording());
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(result.current.take).toBeNull(); expect(result.current.recording).toBe(false);
  expect(fake.fetch).not.toHaveBeenCalled();
});