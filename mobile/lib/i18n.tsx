import { translateCopy } from '../../packages/i18n/translate';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { IntlProvider, useTranslations } from 'use-intl';

import en from '../../packages/i18n/en.json';
import zh from '../../packages/i18n/zh.json';

const storageKey = 'minion-locale';
const messages = { ko: {}, en, zh };
type Language = keyof typeof messages;
const LanguageContext = createContext<((language: Language) => void) | null>(null);

export function LanguageProvider({ children }: PropsWithChildren) {
  const [locale, setLocale] = useState<Language | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(storageKey)
      .then((saved) => setLocale((current) => current ?? (saved === 'en' || saved === 'zh' ? saved : 'ko')))
      .catch((error) => {
        console.warn('Could not load language', error);
        setLocale((current) => current ?? 'ko');
      });
  }, []);

  useEffect(() => {
    if (locale && typeof document !== 'undefined') document.documentElement.lang = locale === 'zh' ? 'zh-Hans' : locale;
  }, [locale]);

  const changeLanguage = useCallback((language: Language) => {
    setLocale(language);
    void AsyncStorage.setItem(storageKey, language).catch((error) => console.warn('Could not save language', error));
  }, []);

  return (
    <LanguageContext.Provider value={changeLanguage}>
      <IntlProvider locale={locale ?? 'ko'} messages={messages[locale ?? 'ko']} timeZone="Asia/Seoul">
        {children}
      </IntlProvider>
    </LanguageContext.Provider>
  );
}

export function useChangeLanguage() {
  const change = useContext(LanguageContext);
  if (!change) throw new Error('LanguageProvider is required');
  return change;
}

export function useCopy() {
  const t = useTranslations();
  return useCallback((source: string, values?: readonly unknown[]) => translateCopy(t, source, values), [t]);
}

export function Copy({ source }: { source: string }) {
  return useCopy()(source);
}

export function useChampionName() {
  const copyText = useCopy();
  return useCallback((name: string) => {
    return copyText('champion:' + name);
  }, [copyText]);
}
