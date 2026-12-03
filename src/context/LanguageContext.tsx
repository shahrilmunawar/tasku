import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AppLanguage = 'id' | 'en';

export const LANGUAGE_STORAGE_KEY = 'tasku_lang_v1';

export interface LanguageContextValue {
  language: AppLanguage;
  locale: 'id-ID' | 'en-US';
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (idText: string, enText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function readStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'id';
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === 'id' || raw === 'en') {
      return raw;
    }
  } catch {
    // Ignore storage restrictions
  }
  return 'id';
}

export function applyLanguageToDocument(lang: AppLanguage): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.lang = lang;
  root.dataset.lang = lang;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => readStoredLanguage());

  useEffect(() => {
    applyLanguageToDocument(language);
  }, [language]);

  const setLanguage = useCallback((nextLang: AppLanguage) => {
    setLanguageState(nextLang);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage restrictions
    }
    applyLanguageToDocument(nextLang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'id' ? 'en' : 'id');
  }, [language, setLanguage]);

  const t = useCallback(
    (idText: string, enText: string) => (language === 'en' ? enText : idText),
    [language],
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        locale: language === 'en' ? 'en-US' : 'id-ID',
        setLanguage,
        toggleLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

const FALLBACK_LANGUAGE: LanguageContextValue = {
  language: 'id',
  locale: 'id-ID',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (idText) => idText,
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext) ?? FALLBACK_LANGUAGE;
}
