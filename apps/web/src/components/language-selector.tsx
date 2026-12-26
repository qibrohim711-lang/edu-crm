'use client';
import { Languages } from 'lucide-react';
import { useLanguage, LanguageCode } from './i18n-provider';

const options: { code: LanguageCode; flag: string; label: string }[] = [
  { code: 'uz', flag: '🇺🇿', label: 'O‘zbekcha' },
  { code: 'ru', flag: '🇷🇺', label: 'Русский' },
  { code: 'en', flag: '🇬🇧', label: 'English' },
];

export function LanguageSelector() {
  const { language, setLanguage, t } = useLanguage();
  return <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:border-blue-300 focus-within:ring-2 focus-within:ring-blue-100">
    <Languages size={15} className="text-slate-500" aria-hidden="true" />
    <span className="sr-only">Tilni tanlang</span>
    <select aria-label="Tilni tanlang" className="max-w-36 bg-transparent outline-none" value={language} onChange={(event) => void setLanguage(event.target.value as LanguageCode)}>
      {options.map((option) => <option key={option.code} value={option.code}>{option.flag} {t(option.label)}</option>)}
    </select>
  </label>;
}
