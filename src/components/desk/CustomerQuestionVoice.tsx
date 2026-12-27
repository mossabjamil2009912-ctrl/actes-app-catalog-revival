import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/desk/ui/button";
import { createAiReplyAudio } from "@/lib/desk/ai-reply-audio";
import type { ReplyAudioPlayer } from "@/lib/desk/reply-audio-player";

const QuestionVoiceContext = createContext<{
  muted: boolean;
  error: string;
  toggle: () => void;
  read: (question: string, retry?: boolean) => void;
  stop: () => void;
  preload: (questions: readonly string[]) => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
} | null>(null);

export function useCustomerQuestionVoice() { return useContext(QuestionVoiceContext); }

/** Customer questions and the customer assistant share one visit-scoped player and mute choice. */
export function CustomerQuestionVoiceProvider({ children }: { children: ReactNode }) {
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const player = useRef<ReplyAudioPlayer | null>(null);
  const read = useCallback((question: string, retry = false) => {
    player.current ??= createAiReplyAudio((playing) => { if (playing) setError(""); }, (message) => setError(message));
    if (retry) { player.current.setEnabled(true); setError(""); }
    void player.current.play(question);
  }, []);
  const stop = useCallback(() => { player.current?.stop(); }, []);
  const preload = useCallback((questions: readonly string[]) => {
    player.current ??= createAiReplyAudio((playing) => { if (playing) setError(""); }, (message) => setError(message));
    void player.current.preload?.(questions);
  }, []);
  const toggle = () => {
    stop();
    setError("");
    player.current?.setEnabled(muted);
    setMuted(!muted);
  };
  useEffect(() => () => player.current?.dispose(), []);
  useEffect(()=>{
    if(!muted) preload([
      customerQuestionSpeech("أهلاً بك في أكتس، كيف نخدمك؟", ["اختر نوع النظام", "المساعد الذكي والدعم الفني"]),
      customerQuestionSpeech("اختر نوع النظام:", ["النظام السكني", "النظام التجاري", "النظام الصناعي", "النظام الزراعي", "النظام الصحي"]),
      customerQuestionSpeech("كيف تريد أن نساعدك؟", ["الدعم الفني", "المساعد الذكي"]),
    ]);
  },[muted,preload]);
  return <QuestionVoiceContext.Provider value={{ muted, error, toggle, read, stop, preload, assistantOpen, setAssistantOpen }}>
    {children}
  </QuestionVoiceContext.Provider>;
}

const shortChoices: Readonly<Record<string, string>> = {
  "النظام السكني": "سكني", "النظام التجاري": "تجاري", "النظام الصناعي": "صناعي",
  "النظام الزراعي": "زراعي", "النظام الصحي": "صحي",
  "فاتورة شهرية (ريال)": "فاتورة شهرية", "استهلاك (كيلووات)": "استهلاك بالكيلووات",
  "استهلاك الديزل (لتر)": "استهلاك الديزل", "إدخال المنظومة": "إدخال المنظومة",
  "شهري (ك.و/شهر)": "شهري", "يومي (ك.و/يوم)": "يومي", "بالساعة (ك.و حمل)": "بالساعة",
  "لدي منظومة سابقة": "منظومة سابقة", "لدي مولد أو كهرباء": "مولد أو كهرباء",
  "⚡ 1 — نظام جهد عالي (High Voltage - HV)": "جهد عالٍ",
  "🔹 2 — نظام جهد منخفض (Low Voltage - 48V)": "جهد منخفض",
  "☀️ نهار 70٪ / ليل 30٪": "معظمها نهار", "⚖️ نهار 50٪ / ليل 50٪": "متوازن",
  "🌙 نهار 30٪ / ليل 70٪": "معظمها ليل", "🕒 حسب ساعات التشغيل": "حسب الساعات",
  "🛡️ حماية فقط — بطاريات تمنع الانقطاع المفاجئ": "حماية فقط",
  "⚖️ تشغيل جزئي بالطاقة الشمسية مع الشبكة/المولد": "تشغيل جزئي",
  "☀️ تشغيل كامل بالطاقة الشمسية": "تشغيل كامل",
  "⚡ أقصى حمل تشغيلي (تكتب الكيلووات)": "حسب أقصى حِمل",
  "🔧 اختيار الإنفرتر بنفسك": "اختيار الإنفرتر بنفسك",
  "بند مانعات الصواعق (اختياري)": "مانعات الصواعق",
  "لوحة توزيع المولد او الشبكة(اختياري)": "لوحة التوزيع",
  "بند قواعد الألواح (اختياري)": "قواعد الألواح",
  "اختر نوع النظام": "اختيار النظام", "المساعد الذكي والدعم الفني": "المساعد أو الدعم الفني",
};

/** Separate spoken choices from written labels; never truncate model names into a different product. */
export function customerQuestionSpeech(question: string, options: readonly string[] = []) {
  const choices = options.filter((label) => label.trim() && !["متابعة", "متابعة لعرض السعر"].includes(label));
  if (!choices.length) return question;
  const brief = choices.map((label) => shortChoices[label] ?? label);
  const longList = brief.length > 5 || brief.some((label) =>
    label.length > 40 || /\d.*(?:kw|kwh|وات|كيلو)|(?:kw|kwh).*\d/i.test(label));
  return `${question}\n${longList ? "اختر من القائمة أمامك." : `${brief.join("، أو ")}.`}`;
}

export function CustomerQuestionVoice({ question, options = [] }: { question: string | null; options?: readonly string[] }) {
  const spoken = question ? customerQuestionSpeech(question, options) : null;
  const voice = useContext(QuestionVoiceContext);
  const read = voice?.read, stop = voice?.stop, muted = voice?.muted;
  const assistantOpen = voice?.assistantOpen;
  useEffect(() => {
    if (spoken && !muted && !assistantOpen) read?.(spoken);
    return () => stop?.();
  }, [spoken, muted, read, stop, assistantOpen]);
  if (!voice || !question || assistantOpen) return null;
  const label = voice.muted || voice.error ? "تشغيل صوت الأسئلة" : "كتم صوت الأسئلة";
  return <div className="flex flex-col items-end gap-1">
    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0"
      aria-label={label} title={label} aria-pressed={voice.muted}
      onClick={() => voice.error && !voice.muted ? voice.read(spoken!, true) : voice.toggle()}>
      {voice.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
    </Button>
    {voice.error && <p role="status" className="text-xs text-muted-foreground">{voice.error}</p>}
  </div>;
}