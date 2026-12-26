'use client';
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { api, ApiResult } from '@/lib/api';
import i18n from '@/i18n/client';

export type LanguageCode = 'uz' | 'ru' | 'en';
const LanguageContext = createContext<{ language: LanguageCode; setLanguage: (language: LanguageCode) => Promise<void> }>({ language: 'uz', setLanguage: async () => undefined });
const asLanguage = (value?: string): LanguageCode | null => value && ['uz', 'ru', 'en'].includes(value.toLowerCase()) ? value.toLowerCase() as LanguageCode : null;

async function accountLanguage(): Promise<LanguageCode | null> {
  try {
    const staff = await api<ApiResult<{ preferredLanguage: string }>>('/auth/me');
    return asLanguage(staff.data.preferredLanguage);
  } catch {
    try {
      const student = await api<ApiResult<{ preferredLanguage: string }>>('/student/me');
      return asLanguage(student.data.preferredLanguage);
    } catch { return null; }
  }
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const local = asLanguage(window.localStorage.getItem('edu-crm-language') ?? undefined) ?? 'uz';
    void i18n.changeLanguage(local);
    document.documentElement.lang = local;
    void accountLanguage().then((language) => {
      if (language) {
        void i18n.changeLanguage(language);
        document.documentElement.lang = language;
        window.localStorage.setItem('edu-crm-language', language);
      }
    });
  }, []);

  const setLanguage = useCallback(async (language: LanguageCode) => {
    await i18n.changeLanguage(language);
    document.documentElement.lang = language;
    window.localStorage.setItem('edu-crm-language', language);
    try {
      await api('/auth/preferences/language', { method: 'PATCH', body: JSON.stringify({ language: language.toUpperCase() }) });
      return;
    } catch { /* Guests and students use the other preference path below. */ }
    try { await api('/student/preferences/language', { method: 'PATCH', body: JSON.stringify({ language: language.toUpperCase() }) }); }
    catch { /* The local preference still persists for unauthenticated visitors. */ }
  }, []);

  const value = useMemo(() => ({ language: asLanguage(i18n.resolvedLanguage) ?? 'uz', setLanguage }), [setLanguage]);
  return <I18nextProvider i18n={i18n}><LanguageContext.Provider value={value}>{children}</LanguageContext.Provider></I18nextProvider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  const { t } = useTranslation();
  return { ...context, language: asLanguage(i18n.resolvedLanguage) ?? context.language, t: (key: string) => String(t(key)) };
}
