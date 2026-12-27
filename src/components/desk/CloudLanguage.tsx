import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Globe } from "lucide-react";
import {
  DEFAULT_CLOUD_LANGUAGE,
  translateCloud,
  type CloudLanguage,
} from "@/lib/desk/cloud-translations";
const CloudLanguageContext = createContext<{
  language: CloudLanguage;
  setLanguage: (language: CloudLanguage) => void;
} | null>(null);
const STORED_LANGUAGE = "actes-cloud-language";
export function CloudLanguageProvider({ children }: { children: ReactNode }) {
  const [language, setState] = useState<CloudLanguage>(DEFAULT_CLOUD_LANGUAGE);
  // The choice made in settings is kept on this device; read after first paint so the server render matches.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORED_LANGUAGE);
      if (saved === "ar" || saved === "en") setState(saved);
    } catch {
      /* storage unavailable: keep the default */
    }
  }, []);
  const setLanguage = (next: CloudLanguage) => {
    setState(next);
    try {
      window.localStorage.setItem(STORED_LANGUAGE, next);
    } catch {
      /* storage unavailable: the choice lasts for this visit */
    }
  };
  return (
    <CloudLanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </CloudLanguageContext.Provider>
  );
}
export function useCloudLanguage() {
  const context = useContext(CloudLanguageContext);
  const language = context?.language ?? "ar";
  return {
    language,
    direction: language === "ar" ? ("rtl" as const) : ("ltr" as const),
    tr: (text: string) => translateCloud(text, language),
    setLanguage: context?.setLanguage,
  };
}
export function CloudLanguageSwitch() {
  const { language, setLanguage } = useCloudLanguage();
  return (
    <button
      type="button"
      className="cloud-language-switch"
      aria-label={language === "en" ? "Switch to Arabic" : "Switch to English"}
      onClick={() => setLanguage?.(language === "en" ? "ar" : "en")}
    >
      <Globe className="size-4" />
    </button>
  );
}
/** The language choice shown in settings. */
export function CloudLanguageChoice() {
  const { language, setLanguage, tr } = useCloudLanguage();
  return (
    <div className="cloud-language-choice" role="group" aria-label={tr("إعدادات اللغة")}>
      <span>
        <Globe className="size-5" /> {tr("إعدادات اللغة")}
      </span>
      <div>
        {(["ar", "en"] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={language === id}
            onClick={() => setLanguage?.(id)}
          >
            {id === "ar" ? "العربية" : "English"}
          </button>
        ))}
      </div>
    </div>
  );
}
