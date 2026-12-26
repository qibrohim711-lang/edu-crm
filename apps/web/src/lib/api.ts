import i18n from '@/i18n/client';

const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
export type ApiResult<T> = { data: T };

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${base}${path}`, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init.headers } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof body.message === 'string' ? body.message : Array.isArray(body.message) ? body.message.join(', ') : 'So‘rovni bajarib bo‘lmadi';
    const translated = i18n.exists(message) ? String(i18n.t(message)) : i18n.resolvedLanguage === 'uz' ? message : String(i18n.t('So‘rovni bajarib bo‘lmadi'));
    throw new Error(translated);
  }
  return body as T;
}
