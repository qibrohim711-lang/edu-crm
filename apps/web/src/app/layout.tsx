import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { AppShell } from '@/components/app-shell';
import { TranslationBoundary } from '@/components/translation-boundary';

export const metadata: Metadata = { title: 'EDU CRM — Ta’lim markazi', description: 'Ta’lim markazi boshqaruv tizimi' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="uz"><body><Providers><TranslationBoundary><AppShell>{children}</AppShell></TranslationBoundary></Providers></body></html>;
}
