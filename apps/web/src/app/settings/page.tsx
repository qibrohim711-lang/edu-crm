'use client';
import { TranslationBoundary } from '@/components/translation-boundary';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Save } from 'lucide-react';
import { api, ApiResult } from '@/lib/api';

type Policy = 'ALLOW' | 'DENY' | 'UNSET';
type Settings = { timezone: string; workStart: string; breakStart: string; breakEnd: string; workEnd: string; attendancePrestartPolicy: Policy; teacherCrossBranchPolicy: Policy; missingAttendancePolicy: string };
const policyLabels: Record<string, string> = { ALLOW: 'Ruxsat', DENY: 'Taqiqlash', UNSET: 'Qaror kutilmoqda' };

export default function SettingsPage() {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Record<string, Policy>>({});
  const query = useQuery({ queryKey: ['settings'], queryFn: () => api<ApiResult<Settings>>('/settings') });
  const save = useMutation({ mutationFn: ({ key, value }: { key: string; value: Policy }) => api(`/settings/${key}`, { method: 'PATCH', body: JSON.stringify({ value }) }), onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }) });
  const items: [keyof Settings, string][] = [['timezone','Vaqt mintaqasi'],['workStart','Ish boshlanishi'],['breakStart','Tanaffus boshlanishi'],['breakEnd','Tanaffus tugashi'],['workEnd','Ish yakuni'],['missingAttendancePolicy','Yuborilmagan davomat']];
  return <TranslationBoundary><div className="space-y-5">
    <div><p className="text-sm text-slate-500">Superadmin uchun global sozlamalar</p><h2 className="mt-1 text-2xl font-bold">Tizim sozlamalari</h2></div>
    {query.error ? <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{query.error.message}</p> : query.isLoading ? <p className="text-sm text-slate-500">Yuklanmoqda…</p> : <>
      <section className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-5">
        {items.map(([key,label]) => <div key={key} className="flex flex-wrap justify-between gap-2 py-4"><span className="text-sm text-slate-600">{label}</span><span className="text-sm font-semibold">{query.data!.data[key]}</span></div>)}
      </section>
      {(['attendancePrestartPolicy','teacherCrossBranchPolicy'] as const).map((key) => {
        const label = key === 'attendancePrestartPolicy' ? 'Dars boshlanishidan oldingi davomat' : 'O‘qituvchining bir nechta filialda ishlashi';
        const current = draft[key] ?? query.data!.data[key];
        return <section key={key} className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"><div><h3 className="font-semibold">{label}</h3><p className="mt-1 text-xs text-slate-500">Joriy holat: {policyLabels[current]}</p></div><div className="flex gap-2"><select aria-label={label} value={current} onChange={(e)=>setDraft((old)=>({...old,[key]:e.target.value as Policy}))} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">{(['UNSET','ALLOW','DENY'] as const).map((value)=><option key={value} value={value}>{policyLabels[value]}</option>)}</select><button disabled={save.isPending||current===query.data!.data[key]} onClick={()=>save.mutate({key,value:current})} className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save size={16}/>Saqlash</button></div></section>;
      })}
      {save.isSuccess && <p role="status" className="flex items-center gap-2 text-sm text-green-700"><Check size={16}/>Sozlama saqlandi.</p>}{save.error&&<p className="text-sm text-red-700">{save.error.message}</p>}
    </>}
    <p className="text-xs text-slate-500">Qaror kutilmoqda holatida darsdan oldingi davomat va boshqa filialga o‘qituvchi tayinlash bloklanadi. Superadmin tasdiqlangan biznes qarorini shu yerda tanlashi mumkin.</p>
  </div></TranslationBoundary>;
}
