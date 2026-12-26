'use client';
import Link from 'next/link';
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@edu-crm/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, GraduationCap, LockKeyhole } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { LanguageSelector } from '@/components/language-selector';
import { LanguageCode, useLanguage } from '@/components/i18n-provider';

type Form = z.infer<typeof loginSchema>;
type LoginResponse = { data: { role: 'SUPERADMIN' | 'ADMIN' | 'TEACHER'; preferredLanguage: 'UZ' | 'RU' | 'EN' } };
export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, language, setLanguage } = useLanguage();
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<Form>({ resolver: zodResolver(loginSchema), defaultValues: { username: '', password: '' } });
  const login = useMutation({ mutationFn: (values: Form) => api<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify(values) }), onSuccess: async (user) => { queryClient.setQueryData(['me'], user); await setLanguage(user.data.preferredLanguage.toLowerCase() as LanguageCode ?? language); router.replace(user.data.role === 'TEACHER' ? '/teacher/dashboard' : '/dashboard'); } });
  return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#f4f7fb] px-4 py-10">
    <div className="absolute right-4 top-4 z-10"><LanguageSelector/></div>
    <div aria-hidden="true" className="login-orb pointer-events-none absolute -left-24 top-1/4 size-72 rounded-full bg-blue-200/40 blur-3xl"/>
    <section className="motion-modal relative w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_16px_50px_rgba(15,23,42,.08)] sm:p-9">
      <div className="mb-8 text-center"><span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-blue-600 text-white"><GraduationCap size={29}/></span><h1 className="text-2xl font-bold tracking-tight">EDU CRM</h1><p className="mt-1 text-sm text-slate-500">{t('Hisobingizga kiring')}</p></div>
      <form className="space-y-5" onSubmit={form.handleSubmit((values) => login.mutate(values))}>
        <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">{t('Login')}</span><input autoComplete="username" className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none transition focus:border-blue-500 focus:ring-3 focus:ring-blue-100" {...form.register('username')} />{form.formState.errors.username && <small className="mt-1 block text-red-600">{t('Loginni kiriting')}</small>}</label>
        <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">{t('Parol')}</span><div className="relative"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" className="h-11 w-full rounded-lg border border-slate-300 px-3 pr-20 outline-none transition focus:border-blue-500 focus:ring-3 focus:ring-blue-100" {...form.register('password')} /><LockKeyhole className="absolute right-10 top-3 text-slate-400" size={18}/><button type="button" aria-label={t(showPassword ? 'Parolni yashirish' : 'Ko‘rinishni ko‘rsatish')} onClick={()=>setShowPassword((value)=>!value)} className="absolute right-2 top-2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>
        {login.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{login.error.message}</p>}
        <Button type="submit" disabled={login.isPending} size="lg" className="w-full disabled:cursor-wait">{login.isPending ? t('Tekshirilmoqda…') : t('Kirish')}</Button>
      </form>
      <div className="mt-5 flex justify-center gap-4 text-sm"><Link className="font-medium text-blue-700 hover:text-blue-900" href="/teacher/login">{t('O‘qituvchi portali')}</Link><Link className="font-medium text-blue-700 hover:text-blue-900" href="/student/login">{t('Talaba portali')}</Link></div>
      <p className="mt-6 text-center text-xs text-slate-500">{t('Ma’lumotlaringiz himoyalangan sessiya orqali uzatiladi.')}</p>
    </section>
  </main>;
}
