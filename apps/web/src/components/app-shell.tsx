'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, BookOpen, CalendarCheck, ChartNoAxesCombined, FileClock, GraduationCap, LayoutDashboard, LogOut, Menu, ScrollText, Settings, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiResult } from '@/lib/api';
import { LanguageSelector } from './language-selector';
import { useLanguage } from './i18n-provider';

type User = { id: string; username: string; role: 'SUPERADMIN' | 'ADMIN' | 'TEACHER'; firstName: string; lastName: string };
const roleKeys: Record<User['role'], string> = { SUPERADMIN: 'Superadmin', ADMIN: 'Administrator', TEACHER: 'O‘qituvchi' };
const nav = [
  { href: '/dashboard', label: 'Bosh sahifa', icon: LayoutDashboard, roles: ['SUPERADMIN', 'ADMIN', 'TEACHER'] },
  { href: '/attendance', label: 'Davomat', icon: CalendarCheck, roles: ['TEACHER', 'ADMIN', 'SUPERADMIN'] },
  { href: '/groups', label: 'Guruhlar', icon: GraduationCap, roles: ['SUPERADMIN', 'ADMIN', 'TEACHER'] },
  { href: '/courses', label: 'Kurslar', icon: BookOpen, roles: ['SUPERADMIN', 'ADMIN', 'TEACHER'] },
  { href: '/students', label: 'O‘quvchilar', icon: Users, roles: ['SUPERADMIN', 'ADMIN', 'TEACHER'] },
  { href: '/branches', label: 'Filiallar', icon: BookOpen, roles: ['SUPERADMIN', 'ADMIN'] },
  { href: '/users', label: 'Jamoa', icon: Users, roles: ['SUPERADMIN', 'ADMIN'] },
  { href: '/reports', label: 'Hisobotlar', icon: ChartNoAxesCombined, roles: ['SUPERADMIN', 'ADMIN', 'TEACHER'] },
  { href: '/notifications', label: 'Bildirishnomalar', icon: Bell, roles: ['SUPERADMIN', 'ADMIN', 'TEACHER'] },
  { href: '/audit', label: 'Davomat tuzatish', icon: FileClock, roles: ['SUPERADMIN'] },
  { href: '/audit-log', label: 'Audit jurnali', icon: ScrollText, roles: ['SUPERADMIN'] },
  { href: '/settings', label: 'Sozlamalar', icon: Settings, roles: ['SUPERADMIN'] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, language } = useLanguage();
  const [open, setOpen] = useState(false);
  const portalRoute = pathname.startsWith('/teacher') || pathname.startsWith('/student');
  const publicLogin = ['/login', '/teacher/login', '/student/login'].includes(pathname);
  const { data, isLoading } = useQuery({ queryKey: ['me'], queryFn: () => api<ApiResult<User>>('/auth/me'), enabled: !publicLogin && !portalRoute });
  const demo = useQuery({ queryKey: ['public-meta'], queryFn: () => api<ApiResult<{ demoMode: boolean }>>('/meta'), enabled: !portalRoute });
  const user = data?.data;
  useEffect(() => { if (!portalRoute && !publicLogin && !isLoading && !user) router.replace('/login'); }, [isLoading, pathname, portalRoute, publicLogin, router, user]);
  if (publicLogin || portalRoute) return <>{children}</>;
  if (isLoading) return <div className="grid min-h-screen place-items-center text-slate-500">{t('Yuklanmoqda…')}</div>;
  if (!user) return null;
  async function logout() { await api('/auth/logout', { method: 'POST' }); router.replace('/login'); }
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-GB' : 'uz-UZ';
  return <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
    {open && <button aria-label={t('Menyuni yopish')} className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden motion-fade" onClick={() => setOpen(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-slate-200 bg-white transition-transform duration-300 ease-out lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-[76px] items-center justify-between border-b border-slate-100 px-6"><Link href="/dashboard" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-blue-600 text-white"><GraduationCap size={23} /></span><span><b className="block text-[15px] tracking-wide">EDU CRM</b><small className="text-xs text-slate-500">{t('Ta’lim markazi')}</small></span></Link><button aria-label={t('Menyuni yopish')} onClick={() => setOpen(false)} className="rounded-lg p-2 transition-colors hover:bg-slate-100 lg:hidden"><X size={20} /></button></div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">{nav.filter((item) => item.roles.includes(user.role)).map((item) => { const Icon = item.icon; const active = pathname === item.href; return <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={`nav-link ${active ? 'nav-link-active bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}><Icon size={18} strokeWidth={1.8} />{t(item.label)}</Link>; })}</nav>
      <div className="border-t border-slate-100 p-4"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">{user.firstName[0]}{user.lastName[0]}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.firstName} {user.lastName}</p><p className="text-xs text-slate-500">{t(roleKeys[user.role])}</p></div><button aria-label={t('Chiqish')} onClick={logout} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100"><LogOut size={17} /></button></div></div>
    </aside>
    <div className="lg:pl-[260px]"><header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-8"><div className="flex min-w-0 items-center gap-3"><button aria-label={t('Menyuni ochish')} className="rounded-lg p-2 transition-colors hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)}><Menu size={21} /></button><div className="min-w-0"><h1 className="truncate text-sm font-semibold sm:text-base">{t(nav.find((item) => item.href === pathname)?.label ?? 'EDU CRM')}</h1><p className="hidden text-xs text-slate-500 sm:block">{t('Ta’lim markazi boshqaruv tizimi')}</p></div></div><div className="flex shrink-0 items-center gap-2 sm:gap-4">{demo.data?.data.demoMode && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold tracking-wide text-amber-800 sm:text-xs">{t('Demo rejimi')}</span>}<LanguageSelector/><div className="hidden text-right sm:block"><p className="text-xs font-medium sm:text-sm">{new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Tashkent', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p><p className="text-xs text-slate-500">Toshkent vaqti</p></div></div></header><main className="page-transition mx-auto w-full max-w-[1500px] p-4 sm:p-8">{children}</main></div>
  </div>;
}
