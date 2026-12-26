'use client';
import { TranslationBoundary } from '@/components/translation-boundary';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CircleAlert, Clock3, Save } from 'lucide-react';
import { api, ApiResult } from '@/lib/api';

type Lesson = { id: string; groupName: string; branchName: string; startsAt: string; endsAt: string; studentCount: number; submittedCount: number; submitted: boolean };
type Student = { id: string; firstName: string; lastName: string; phone?: string | null; status: Status | null };
type SessionUser = { role: 'SUPERADMIN' | 'ADMIN' | 'TEACHER' };
type Status = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
const statuses: { value: Status; label: string; style: string; selected: string }[] = [
  { value: 'PRESENT', label: 'Keldi', style: 'bg-green-50 text-green-700 hover:bg-green-100', selected: 'bg-green-600 text-white' },
  { value: 'ABSENT', label: 'Kelmadi', style: 'bg-red-50 text-red-700 hover:bg-red-100', selected: 'bg-red-600 text-white' },
  { value: 'LATE', label: 'Kechikdi', style: 'bg-orange-50 text-orange-700 hover:bg-orange-100', selected: 'bg-orange-500 text-white' },
  { value: 'EXCUSED', label: 'Sababli', style: 'bg-blue-50 text-blue-700 hover:bg-blue-100', selected: 'bg-blue-600 text-white' },
];
const fmt = (value: string) => new Intl.DateTimeFormat('uz-UZ', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
function AttendanceContent() {
  const params = useSearchParams();
  const [selected, setSelected] = useState('');
  const [values, setValues] = useState<Record<string, Status>>({});
  const [notice, setNotice] = useState('');
  const qc = useQueryClient();
  const identity = useQuery({ queryKey: ['me'], queryFn: () => api<ApiResult<SessionUser>>('/auth/me') });
  const canEdit = identity.data?.data.role === 'TEACHER';
  const today = useQuery({ queryKey: ['attendance-today'], queryFn: () => api<ApiResult<Lesson[]>>('/attendance/today') });
  const requested = params.get('lesson');
  const selectedId = selected && today.data?.data.some((l) => l.id === selected) ? selected : requested && today.data?.data.some((l) => l.id === requested) ? requested : today.data?.data[0]?.id ?? '';
  const active = today.data?.data.find((l) => l.id === selectedId);
  const roster = useQuery({ queryKey: ['lesson-roster', selectedId], queryFn: () => api<ApiResult<Student[]>>(`/attendance/lessons/${selectedId}/students`), enabled: !!selectedId });
  const statusFor = (student: Student) => values[student.id] ?? student.status ?? undefined;
  const save = useMutation({ mutationFn: (payload: { lessonOccurrenceId: string; entries: { studentId: string; status: Status }[] }) => api('/attendance/bulk', { method: 'POST', body: JSON.stringify(payload) }), onSuccess: async () => { setNotice('Davomat muvaffaqiyatli saqlandi'); setValues({}); await Promise.all([qc.invalidateQueries({ queryKey: ['attendance-today'] }), qc.invalidateQueries({ queryKey: ['lesson-roster', selectedId] })]); setTimeout(() => setNotice(''), 3500); } });
  const allMarked = !!roster.data?.data.length && roster.data.data.every((student) => statusFor(student));
  return <TranslationBoundary><div className="space-y-6">
    <div><p className="text-sm text-slate-500">Davomatni tez va aniq kiriting</p><h2 className="mt-1 text-2xl font-bold tracking-tight">Bugungi davomat</h2></div>
    {notice && <p role="status" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"><Check size={17}/>{notice}</p>}
    {today.error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{today.error.message}</p>}
    {!today.isLoading && !today.error && !today.data?.data.length && <div className="rounded-xl border border-slate-200 bg-white p-12 text-center"><Clock3 className="mx-auto text-slate-300" size={30}/><p className="mt-3 font-medium">Bugun dars rejalashtirilmagan</p><p className="mt-1 text-sm text-slate-500">Jadvaldagi bugungi darslar shu yerda ko‘rinadi.</p></div>}
    {!!today.data?.data.length && <>
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"><label htmlFor="lesson" className="mb-2 block text-sm font-semibold">Darsni tanlang</label><select id="lesson" value={selectedId} onChange={(e) => { setSelected(e.target.value); setValues({}); }} className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500 sm:max-w-xl">{today.data.data.map((l) => <option key={l.id} value={l.id}>{l.groupName} · {fmt(l.startsAt)}–{fmt(l.endsAt)} · {l.branchName}</option>)}</select>{active && <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500"><span>{active.studentCount} nafar o‘quvchi</span><span>{active.submittedCount}/{active.studentCount} belgilangan</span><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active.submitted ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{active.submitted ? 'Davomat yuborilgan' : 'Davomat kutilmoqda'}</span></div>}</section>
      {roster.isLoading ? <div className="space-y-3">{[1,2,3].map((x) => <div key={x} className="h-20 animate-pulse rounded-xl bg-slate-200"/>)}</div> : roster.error ? <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{roster.error.message}</p> : <section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5"><div><h3 className="font-semibold">O‘quvchilar ro‘yxati</h3><p className="mt-1 text-xs text-slate-500">{canEdit ? 'Holatni tanlang va saqlang' : 'Davomat ko‘rish rejimi'}</p></div>{canEdit && <button disabled={!allMarked || save.isPending} onClick={() => save.mutate({ lessonOccurrenceId: selectedId, entries: roster.data!.data.map((s) => ({ studentId: s.id, status: statusFor(s)! })) })} className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Save size={16}/>{save.isPending ? 'Saqlanmoqda…' : 'Davomatni saqlash'}</button>}</div>{save.error && <p className="mx-4 mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:mx-5"><CircleAlert size={16}/>{save.error.message}</p>}{!roster.data?.data.length ? <p className="p-8 text-center text-sm text-slate-500">Guruhda faol o‘quvchilar yo‘q.</p> : <div className="divide-y divide-slate-100">{roster.data.data.map((student, index) => <div key={student.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{index + 1}</span><div><p className="font-medium">{student.lastName} {student.firstName}</p>{student.phone && <p className="mt-0.5 text-xs text-slate-500">{student.phone}</p>}</div></div><div className="grid grid-cols-2 gap-2 sm:flex">{statuses.map((s) => <button key={s.value} disabled={!canEdit} aria-pressed={statusFor(student) === s.value} onClick={() => setValues((old) => ({ ...old, [student.id]: s.value }))} className={`min-w-[82px] rounded-lg px-3 py-2 text-xs font-semibold transition sm:min-w-[90px] disabled:cursor-default ${statusFor(student) === s.value ? s.selected : s.style}`}>{s.label}</button>)}</div></div>)}</div>}</section>}
      {!allMarked && !!roster.data?.data.length && <p className="text-xs text-slate-500">Davomatni saqlash uchun har bir o‘quvchining holatini belgilang.</p>}
    </>}
  </div></TranslationBoundary>;
}

export default function AttendancePage() {
  return <Suspense fallback={<div className="p-8 text-sm text-slate-500">Davomat yuklanmoqda…</div>}><AttendanceContent /></Suspense>;
}
