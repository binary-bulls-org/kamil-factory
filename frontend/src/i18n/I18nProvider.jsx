import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { LANGUAGE_KEY, loadJSON, saveJSON } from "@/lib/storage";

import en from "./en";
import pl from "./pl";

export const DICTIONARIES = { pl, en };
export const LANGUAGES = Object.keys(DICTIONARIES);
export const LOCALES = { pl: "pl-PL", en: "en-GB" };

export function detectLanguage() {
  const saved = loadJSON(LANGUAGE_KEY);
  if (LANGUAGES.includes(saved)) return saved;
  const browser = (typeof navigator !== "undefined" && navigator.language) || "pl";
  return browser.toLowerCase().startsWith("pl") ? "pl" : "en";
}

function lookup(dictionary, key) {
  return key.split(".").reduce((node, part) => (node && typeof node === "object" ? node[part] : undefined), dictionary);
}

function interpolate(text, vars) {
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] !== undefined ? String(vars[name]) : match));
}

/** Build a translate function for one language. Exported for tests. */
export function makeTranslator(language) {
  const dictionary = DICTIONARIES[language] ?? pl;
  const plurals = new Intl.PluralRules(LOCALES[language] ?? "pl-PL");
  return (key, vars = {}) => {
    let value = lookup(dictionary, key);
    if (value === undefined) value = lookup(en, key);
    if (value === undefined) return key;
    if (typeof value === "object") {
      const form = plurals.select(Number(vars.count ?? 0));
      value = value[form] ?? value.other;
      if (typeof value !== "string") return key;
    }
    return interpolate(value, vars);
  };
}

const I18nContext = createContext(null);

export function I18nProvider({ children, initialLanguage }) {
  const [language, setLanguageState] = useState(() => initialLanguage ?? detectLanguage());

  const setLanguage = useCallback((next) => {
    if (!LANGUAGES.includes(next)) return;
    setLanguageState(next);
    saveJSON(LANGUAGE_KEY, next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(
    () => ({ language, locale: LOCALES[language], setLanguage, t: makeTranslator(language) }),
    [language, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside <I18nProvider>");
  return context;
}
