// Speech-only pronunciation helpers; written answers remain untouched.
const TERMS: [RegExp, string][] = [
  [/(^|[^\u0621-\u064A\u064B-\u065F])(ال)?حمل(?=$|[^\u0621-\u064A\u064B-\u065F])/g, "$1$2حِمْل"],
  [/أحمال/g, "أَحْمَال"],
  [/كيلووات|كيلوواط/g, "كِيلُو وَاط"],
  [/ك\.و\/?شهر/g, "كِيلُو وَاط في الشَّهْر"],
  [/ك\.و\/?يوم/g, "كِيلُو وَاط في اليَوْم"],
  [/(ال)?استرنقات/g, "$1اِسْتْرِنْقَات"],
  [/(ال)?استرنق/g, "$1اِسْتْرِنْق"],
  [/ACTES|أ[\u064B-\u065F]*ك[\u064B-\u065F]*ت[\u064B-\u065F]*س[\u064B-\u065F]*/gi, "أَكْتِس"],
  [/High\s+Voltage/gi, "جُهْد عَالٍ"],
  [/Low\s+Voltage/gi, "جُهْد مُنْخَفِض"],
  [/\bHV\b/g, "جُهْد عَالٍ"],
  [/\bLV\b/g, "جُهْد مُنْخَفِض"],
  [/\bSLD\b/gi, "إِسْ إِلْ دِي"],
  [/(\d)\s*kWh\b/gi, "$1 كِيلُووَاطْ سَاعَةْ"],
  [/(\d)\s*kWp\b/gi, "$1 كِيلُووَاطْ"],
  [/(\d)\s*kW\b/gi, "$1 كِيلُووَاطْ"],
  [/(\d)\s*W\b/g, "$1 وَاطْ"],
  [/(\d)\s*Ah\b/gi, "$1 أَمْبِيرْ سَاعَةْ"],
  [/(\d)\s*A\b/g, "$1 أَمْبِيرْ"],
  [/(\d)\s*V\b/g, "$1 فُولْتْ"],
  [/\bkWh\b/gi, "كِيلُو وَاط سَاعَة"],
  [/\bkWp?\b/gi, "كِيلُو وَاط"],
  [/\bMPPT\b/gi, "إِمْ بِي بِي تِي"],
  [/\bIP\s*(\d+)/gi, "آي بِي $1"],
  [/\bPV\b/g, "بِي فِي"],
  [/\$/g, " دُولَارْ"],
  [/دايا|دِيِه|Deye/gi, "دَايَا"],
  [/سوليس|Solis/gi, "سُولِيسْ"],
  [/هواوي|Huawei/gi, "هُوَاوِي"],
  [/جروات|Growatt/gi, "جْرُو وَاط"],
  [/جودوي|Goodwe/gi, "جُودْ وِي"],
  [/بايلونتك|Pylontech/gi, "بَايْلُونْتِكْ"],
  [/هيثيوم|Hithium/gi, "هِيثْيُومْ"],
  [/سانتك|سنتك|Suntech/gi, "سَانْتِكْ"],
  [/فيدوس|Fidus/gi, "فِيدُوسْ"],
  [/إنفرتر|انفرتر/g, "إِنْفِرْتَرْ"],
  [/بطارية/g, "بَطَّارِيَّةْ"],
  [/ألواح/g, "أَلْوَاحْ"],
];
/** Pause only at sentence endings; retain vowels and shadda inside sentences. */
export function waqf(text: string): string {
  return text.replace(
    /[\u0621-\u064A][\u0621-\u064A\u064B-\u0652\u0670]*(?=[ \t]*[»"')\]]*[ \t]*(?:[.!؟?;؛\n]|$))/g,
    (w) => {
      const base = w.replace(/[\u064B-\u0650\u0652]/g, (mark, offset: number) =>
        /^[\u064B-\u0652]*$/.test(w.slice(offset)) ? "" : mark);
      if (!base || /[اىآوي][\u0651]?$/.test(base)) return base;
      return base + "\u0652";
    },
  );
}
export function spokenText(raw: string): string {
  let t = raw
    .split("\n")
    .filter((l) => !l.trim().startsWith("|"))
    .join("\n")
    .replace(/[*#_`>|]+/g, " ");
  for (const [r, v] of TERMS) t = t.replace(r, v);
  return waqf(t).replace(/\s+/g, " ").trim();
}
/** A pronunciation pass may add marks only, never alter numbers, codes or wording. */
export function sameSpeechContent(original: string, vocalized: string): boolean {
  const plain = (s: string) => s.replace(/[\u064B-\u065F\u0670]/g, "").replace(/\s+/g, " ").trim();
  return plain(original) === plain(vocalized);
}
const MALE = /tariq|tarik|maged|majed|naayf|naif|hamed|shakir|fahed|omar|hamdan|طارق|ماجد|نايف|حامد|شاكر|عمر|حمدان|ذكر|\bmale\b/i;
const FEMALE = /laila|layla|mariam|maryam|salma|zariyah|hoda|amira|female|zeina|sana|fatima/i;
/** Prefers a male Arabic voice; lowers the pitch when only an unknown or female voice exists. */
export function pickMaleVoice<T extends { name: string; lang: string; voiceURI?: string }>(
  voices: T[],
): { voice?: T | undefined; pitch: number } {
  const ar = voices.filter((v) => v.lang.toLowerCase().startsWith("ar"));
  const id = (v: T) => `${v.name} ${v.voiceURI ?? ""}`;
  const male = ar.find((v) => MALE.test(id(v)) && !FEMALE.test(id(v)));
  if (male) return { voice: male, pitch: 0.95 };
  return { voice: ar.find((v) => !FEMALE.test(id(v))) ?? ar[0], pitch: 0.75 };
}
