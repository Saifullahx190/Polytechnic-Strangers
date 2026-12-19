import { useEffect, useState } from 'react';
import type { UiLanguage } from '../shared/i18n';

export const LANG_STORAGE_KEY = 'ps_lang';

export function resolveInitialLanguage(saved: string | null): UiLanguage {
  return saved === 'bn' ? 'bn' : 'en';
}

function getInitialLanguage(): UiLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    return resolveInitialLanguage(window.localStorage.getItem(LANG_STORAGE_KEY));
  } catch {
    return 'en';
  }
}

export function useLanguage() {
  const [lang, setLang] = useState<UiLanguage>(getInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }, [lang]);

  const toggleLang = () => {
    setLang((prev) => (prev === 'en' ? 'bn' : 'en'));
  };

  return { lang, setLang, toggleLang };
}
