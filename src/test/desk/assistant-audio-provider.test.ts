import { File as NodeFile, Blob as NodeBlob } from "node:buffer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ generate: vi.fn(), get: vi.fn(), stream: vi.fn(), client: vi.fn(), ask: vi.fn(), speech: vi.fn() }));
vi.mock("@/lib/desk/ai.server", () => ({ askAI: mock.ask }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class { constructor(options: unknown) { mock.client(options); } models = { get: mock.get, generateContent: mock.generate, generateContentStream: mock.stream }; },
  ApiError: class extends Error { status: number; constructor(o: { status: number; message: string }) { super(o.message); this.status = o.status; } },
}));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateSpeech: mock.speech, GatewayError: class extends Error {} }));
import { ApiError } from "@google/genai";
import { generateAssistantSpeech, transcribeRecording, pcmWav, SPEECH_MODEL, vocalizeAssistantText } from "@/lib/desk/assistant-audio.server";
import { handleAssistantAudio } from "@/lib/desk/assistant-audio-handler.server";

beforeEach(() => { vi.stubGlobal("File", NodeFile); vi.stubGlobal("Blob", NodeBlob); vi.stubEnv("GOOGLE_API_KEY", "test-key"); Object.values(mock).forEach((fn) => fn.mockReset()); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("owner-only audio provider", () => {
  it("shares only fixed question recordings across requests, never private assistant text", async()=>{
    const saved=new Map<string,Response>();
    const cache={match:vi.fn(async(key:string)=>saved.get(key)?.clone()),put:vi.fn(async(key:string,value:Response)=>{saved.set(key,value);})};
    vi.stubGlobal("caches",{default:cache});
    mock.speech.mockImplementation(async()=>({toResponse:()=>new Response("voice",{headers:{"content-type":"audio/wav"}})}));
    const request=(text:string)=>new Request("https://app.example/api/assistant-speech",{method:"POST",headers:{origin:"https://app.example","sec-fetch-site":"same-origin"},body:JSON.stringify({text})});
    expect(await (await handleAssistantAudio(request("أدخل اسمك للمتابعة"),"speech")).text()).toBe("voice");
    expect(await (await handleAssistantAudio(request("أدخل اسمك للمتابعة"),"speech")).text()).toBe("voice");
    expect(mock.speech).toHaveBeenCalledOnce();expect(cache.put).toHaveBeenCalledOnce();
    await handleAssistantAudio(request("اسم العميل أحمد ورقمه 770123456"),"speech");
    await handleAssistantAudio(request("اسم العميل أحمد ورقمه 770123456"),"speech");
    expect(mock.speech).toHaveBeenCalledTimes(3);expect(cache.put).toHaveBeenCalledOnce();
    expect([...saved.keys()].join()).not.toContain("أدخل");
  });
  it("adds vowels without altering content and enforces sentence-final sukun", async () => {
    mock.ask.mockResolvedValue("قُدْرَةٌ كَبِيرَةٌ. F018");
    expect(await vocalizeAssistantText("قدرة كبيرة. F018")).toBe("قُدْرَةٌ كَبِيرَةْ. F018");
    expect(mock.ask.mock.calls[0]?.[0].input).toBe("قدرة كبيرة. F018");
  });
  it("rejects a vocalization that changes a numeric rating", async () => {
    mock.ask.mockResolvedValue("قُدْرَةُ 60 كِيلُو");
    await expect(vocalizeAssistantText("قدرة 50 كيلو")).rejects.toMatchObject({ status: 502 });
    expect(mock.ask).toHaveBeenCalledOnce();
  });
  it("serves speech-only vowels through the same-origin endpoint without generating audio", async () => {
    mock.ask.mockResolvedValue("هَذَا جَوَابٌ.");
    const request = new Request("https://app.example/api/assistant-speech", { method: "POST", headers: { origin: "https://app.example", "sec-fetch-site": "same-origin", "content-type": "application/json" }, body: JSON.stringify({ text: "هذا جواب.", format: "vocalized" }) });
    const response = await handleAssistantAudio(request, "speech");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "هَذَا جَوَابْ." });
    expect(mock.generate).not.toHaveBeenCalled();
  });
  it("uses the selected third sample voice and style through the Gateway, not the device or Google key", async () => {
    mock.speech.mockResolvedValue({ toResponse: (init: ResponseInit) => new Response(new Uint8Array([1, 2]), { ...init, headers: { ...init.headers, "content-type": "audio/wav" } }) });
    const audio = await generateAssistantSpeech("20 كيلوواط F018");
    expect(audio.headers.get("content-type")).toBe("audio/wav");
    expect(audio.headers.get("cache-control")).toBe("private, no-store");
    expect((await audio.arrayBuffer()).byteLength).toBe(2);
    expect(mock.speech).toHaveBeenCalledWith(expect.objectContaining({ model: SPEECH_MODEL,
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { languageCode: "ar", voiceConfig: { prebuiltVoiceConfig: { voiceName: "Rasalgethi" } } } },
    }));
    const part = mock.speech.mock.calls[0]?.[0].contents[0].parts[0];
    expect(part.speechMetadata.style).toContain("صوت إعلامي رجالي"); expect(part.speechMetadata.style).toContain("يمنية صنعانية");
    expect(part.text).toBe("20 كِيلُو وَاط F018");
    expect(part.text).not.toContain("صوت إعلامي");
    expect(mock.client).not.toHaveBeenCalled();
  });
  it("never retries failed speech or falls back to device/Google synthesis", async () => {
    mock.speech.mockRejectedValue(new Error("failed"));
    await expect(generateAssistantSpeech("سؤال")).rejects.toMatchObject({ status: 502 });
    expect(mock.speech).toHaveBeenCalledOnce(); expect(mock.client).not.toHaveBeenCalled();
  });
  it("pronounces electrical load and Latin units in Arabic without changing fault codes", async () => {
    mock.speech.mockResolvedValue({ toResponse: () => new Response("audio") });
    await generateAssistantSpeech("حدد حمل كل فترة بالكيلووات. Solis 20kW F018");
    const script = mock.speech.mock.calls[0]?.[0].contents[0].parts[0].text;
    expect(script).toBe("حدد حِمْل كل فترة بالكِيلُو وَاطْ. سُولِيسْ 20 كِيلُووَاطْ F018");
    expect(mock.ask).not.toHaveBeenCalled();
  });
  it("preserves spoken text and uncertainty before quote processing", async () => {
    mock.stream.mockResolvedValue((async function* () { yield { text: '{"text":"فاتورتي ثلاثين ألف في خمسة عشر يوم F018","unclear":true}' }; })());
    const file = new File([new Uint8Array(2048)], "question.webm", { type: "audio/webm" });
    expect(await transcribeRecording(file)).toEqual({ text: "فاتورتي ثلاثين ألف في خمسة عشر يوم F018", unclear: true });
    expect(mock.stream.mock.calls[0]?.[0].contents[0].parts[1].inlineData.mimeType).toBe("audio/webm");
  });
  it("rejects unsafe callers and real oversized bytes before calling Google", async () => {
    expect((await handleAssistantAudio(new Request("https://app.example/api/assistant-speech", { method: "POST", body: '{}' }), "speech")).status).toBe(403);
    const request = new Request("https://app.example/api/assistant-speech", { method: "POST", headers: { origin: "https://app.example", "sec-fetch-site": "same-origin" }, body: "x".repeat(5001) });
    expect((await handleAssistantAudio(request, "speech")).status).toBe(413); expect(mock.client).not.toHaveBeenCalled();
  });
  it("validates duration and recording size before uploading", async () => {
    const request = new Request("https://app.example/api/assistant-transcribe", { method: "POST", headers: { origin: "https://app.example", "sec-fetch-site": "same-origin", "content-type": "audio/webm", "x-recording-seconds": "91" }, body: new Uint8Array(2048) });
    expect((await handleAssistantAudio(request, "transcribe")).status).toBe(400); expect(mock.stream).not.toHaveBeenCalled();
  });
  it("fails safely without a key", async () => { vi.stubEnv("GOOGLE_API_KEY", ""); await expect(transcribeRecording(new File([new Uint8Array(2048)], "question.webm", { type: "audio/webm" }))).rejects.toMatchObject({ status: 401 }); expect(mock.client).not.toHaveBeenCalled(); });
  it("writes the actual PCM size into the WAV header", () => { const wav = pcmWav(new Uint8Array(100)); expect(new DataView(wav.buffer).getUint32(40, true)).toBe(100); });
});
