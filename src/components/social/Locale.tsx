import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
type Locale = "ar" | "en";
const Context = createContext<{
  locale: Locale;
  toggle: () => void;
  t: (ar: string, en: string) => string;
}>({ locale: "ar", toggle: () => {}, t: (ar) => ar });
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>("ar");
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    // Leaving the app hands the page direction back to the launcher.
    return () => {
      document.documentElement.lang = "en";
      document.documentElement.removeAttribute("dir");
    };
  }, [locale]);
  return (
    <Context.Provider
      value={{
        locale,
        toggle: () => setLocale((l) => (l === "ar" ? "en" : "ar")),
        t: (ar, en) => (locale === "ar" ? ar : en),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useLocale() {
  return useContext(Context);
}
