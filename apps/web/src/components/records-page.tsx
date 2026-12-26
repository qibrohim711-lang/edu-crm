'use client';
import { TranslationBoundary } from '@/components/translation-boundary';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Search, X } from 'lucide-react';
import { api, ApiResult } from '@/lib/api';

type RecordValue = Record<string, unknown>;
type Me = { role: 'SUPERADMIN' | 'ADMIN' | 'TEACHER' };
type Option = { id: string; name: string };
function text(value: unknown): string {
  if (value == null) return 'вЂ”';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map((v) => typeof v === 'object' && v ? text((v as RecordValue).name ?? (v as RecordValue).firstName ?? (v as RecordValue).branch ?? (v as RecordValue).group ?? (v as RecordValue).course ?? (v as RecordValue).weekday ?? '') : text(v)).join(', ') || 'вЂ”';
  if (typeof value === 'object') return text((value as RecordValue).name ?? (value as RecordValue).firstName ?? (value as RecordValue).branch ?? (value as RecordValue).group ?? (value as RecordValue).course ?? '');
  return 'вЂ”';
}
const configs: Record<string, { title: string; subtitle: string; endpoint: string; columns: [string, string][] }> = {
  branches: { title: 'Filiallar', subtitle: 'Sizga ruxsat berilgan filiallar', endpoint: '/branches', columns: [['name','Filial nomi'],['isActive','Holat'],['createdAt','QoвЂshilgan']] },
  groups: { title: 'Guruhlar', subtitle: 'Guruhlar va biriktirilgan dars jadvali', endpoint: '/groups', columns: [['name','Guruh'],['course','Kurs'],['branch','Filial'],['teacher','OвЂqituvchi'],['students','OвЂquvchilar'],['schedules','Darslar']] },
  students: { title: 'OвЂquvchilar', subtitle: 'Faol va tarixiy guruh aвЂ™zoligi saqlanadi', endpoint: '/students', columns: [['lastName','Familiya'],['firstName','Ism'],['phone','Telefon'],['branch','Filial'],['memberships','Guruhlar'],['isActive','Holat']] },
  courses: { title: 'Kurslar', subtitle: 'Markazda mavjud taвЂ™lim yoвЂnalishlari', endpoint: '/courses', columns: [['name','Kurs nomi'],['description','Tavsif'],['isActive','Holat']] },
  users: { title: 'Jamoa', subtitle: 'Xodimlar va hisob holati', endpoint: '/users', columns: [['lastName','Familiya'],['firstName','Ism'],['username','Login'],['role','Rol'],['isActive','Holat'],['adminBranches','Filiallar']] },
};

export function RecordsPage({ kind }: { kind: keyof typeof configs }) {
  const cfg = configs[kind];
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<RecordValue | null>(null);
  const [notice, setNotice] = useState('');
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: () => api<ApiResult<Me>>('/auth/me') });
  const branches = useQuery({ queryKey: ['branches'], queryFn: () => api<ApiResult<Option[]>>('/branches'), enabled: kind === 'users' && me.data?.data.role === 'SUPERADMIN' });
  const courses = useQuery({ queryKey: ['courses'], queryFn: () => api<ApiResult<Option[]>>('/courses'), enabled: kind === 'users' && me.data?.data.role === 'SUPERADMIN' });
  const query = useQuery({ queryKey: [kind], queryFn: () => api<ApiResult<RecordValue[]>>(cfg.endpoint) });
  const rows = useMemo(() => (query.data?.data ?? []).filter((row) => Object.values(row).some((value) => text(value).toLocaleLowerCase().includes(search.toLocaleLowerCase()))), [query.data, search]);
  const pageSize = 10;
  const pageRows = rows.slice(page * pageSize, (page + 1) * pageSize);
  const canManage = me.data?.data.role === 'SUPERADMIN';
  const save = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) => api(`${cfg.endpoint}/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    onSuccess: async () => { setEditing(null); setNotice('MaвЂ™lumot saqlandi'); await qc.invalidateQueries({ queryKey: [kind] }); setTimeout(() => setNotice(''), 3000); },
  });
  const changeActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api(kind === 'users' ? `/users/${id}/status` : `${cfg.endpoint}/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [kind] }),
  });
  function submitEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const data: Record<string, unknown> = {};
    for (const key of ['name','firstName','lastName','username','phone','parentPhone','description']) {
      const value = form.get(key);
      if (value !== null) data[key] = value || null;
    }
    if (['branches','courses','students','groups'].includes(kind)) data.isActive = form.get('isActive') === 'on';
    const roleName = typeof editing.role === 'object' && editing.role ? (editing.role as RecordValue).name : undefined;
    if (kind === 'users' && roleName === 'ADMIN') data.branchIds = form.getAll('branchIds').map(String);
    if (kind === 'users' && roleName === 'TEACHER') data.courseIds = form.getAll('courseIds').map(String);
    if (kind === 'users' && form.get('password')) data.password = form.get('password');
    save.mutate({ id: String(editing.id), data });
  }
  const textField = (name: string, label: string, value?: unknown, required = false, type = 'text') => <label key={name} className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span><input name={name} type={type} required={required} defaultValue={typeof value === 'string' ? value : ''} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"/></label>;

  return <TranslationBoundary><div className="space-y-6">
    <div><p className="text-sm text-slate-500">EDU CRM maвЂ™lumotlari</p><h2 className="mt-1 text-2xl font-bold tracking-tight">{cfg.title}</h2><p className="mt-1 text-sm text-slate-500">{cfg.subtitle}</p></div>
    {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div className="relative w-full sm:max-w-xs"><Search size={16} className="absolute left-3 top-3 text-slate-400"/><input aria-label="Qidirish" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="QidirishвЂ¦" className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm outline-none focus:border-blue-500"/></div><span className="text-sm text-slate-500">Jami: {rows.length}</span></div>
      {query.isLoading ? <div className="space-y-3 p-5">{[1,2,3].map((v) => <div key={v} className="h-10 animate-pulse rounded bg-slate-100"/>)}</div> : query.error ? <p role="alert" className="p-5 text-sm text-red-700">{query.error.message}</p> : !rows.length ? <div className="p-10 text-center text-sm text-slate-500">MaвЂ™lumot topilmadi.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[740px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{cfg.columns.map(([, label]) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}{canManage&&<th className="px-4 py-3">Amallar</th>}</tr></thead><tbody className="divide-y divide-slate-100">{pageRows.map((row, i) => <tr key={String(row.id ?? i)} className="hover:bg-slate-50/70">{cfg.columns.map(([key]) => <td key={key} className="max-w-[260px] px-4 py-3.5 text-slate-700">{key === 'isActive' ? <span className={`rounded-full px-2 py-1 text-xs font-medium ${row[key] ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600'}`}>{row[key] ? 'Faol' : 'Faol emas'}</span> : key === 'createdAt' && typeof row[key] === 'string' ? new Intl.DateTimeFormat('uz-UZ', { timeZone: 'Asia/Tashkent', dateStyle: 'medium' }).format(new Date(row[key] as string)) : <span className="line-clamp-2">{text(row[key])}</span>}</td>)}{canManage&&<td className="px-4 py-3"><div className="flex gap-2"><button aria-label="Tahrirlash" onClick={()=>setEditing(row)} className="rounded-md p-2 text-slate-600 hover:bg-slate-100"><Edit3 size={16}/></button>{typeof row.isActive==='boolean'&&<button onClick={()=>changeActive.mutate({id:String(row.id),isActive:!row.isActive})} className="rounded-md border border-slate-300 px-2 py-1 text-xs">{row.isActive?'Faolsizlantirish':'Faollashtirish'}</button>}</div></td>}</tr>)}</tbody></table></div>}
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3"><span className="text-xs text-slate-500">{rows.length ? `${page * pageSize + 1}вЂ“${Math.min(rows.length, (page + 1) * pageSize)} / ${rows.length}` : '0 ta'}</span><div className="flex gap-2"><button disabled={page === 0} onClick={() => setPage((v) => v - 1)} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-40">Oldingi</button><button disabled={(page + 1) * pageSize >= rows.length} onClick={() => setPage((v) => v + 1)} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-40">Keyingi</button></div></div>
    </section>
    {editing && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="edit-record-title" className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl"><div className="mb-4 flex items-center justify-between"><h3 id="edit-record-title" className="text-lg font-semibold">{cfg.title} tahrirlash</h3><button aria-label="Yopish" onClick={()=>setEditing(null)} className="rounded p-1 hover:bg-slate-100"><X size={18}/></button></div><form onSubmit={submitEdit} className="space-y-3">{kind==='branches'&&<>{textField('name','Filial nomi',editing.name,true)}<label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={Boolean(editing.isActive)}/>Faol</label></>}{kind==='courses'&&<>{textField('name','Kurs nomi',editing.name,true)}{textField('description','Tavsif',editing.description)}<label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={Boolean(editing.isActive)}/>Faol</label></>}{kind==='groups'&&<>{textField('name','Guruh nomi',editing.name,true)}<label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={Boolean(editing.isActive)}/>Faol</label></>}{kind==='students'&&<>{textField('firstName','Ism',editing.firstName,true)}{textField('lastName','Familiya',editing.lastName,true)}{textField('phone','Telefon',editing.phone)}{textField('parentPhone','Ota-ona telefoni',editing.parentPhone)}<label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={Boolean(editing.isActive)}/>Faol</label></>}{kind==='users'&&<>{textField('username','Login',editing.username,true)}{textField('firstName','Ism',editing.firstName,true)}{textField('lastName','Familiya',editing.lastName,true)}{textField('phone','Telefon',editing.phone)}{textField('password','Yangi parol (ixtiyoriy)','',false,'password')}{(editing.role as RecordValue)?.name==='ADMIN'&&<label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Biriktirilgan filiallar</span><select multiple name="branchIds" defaultValue={Array.isArray(editing.adminBranches)?editing.adminBranches.map((x)=>String((x as RecordValue).branchId)):[]} className="h-24 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{branches.data?.data.map((b)=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}{(editing.role as RecordValue)?.name==='TEACHER'&&<label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Kurs mutaxassisliklari</span><select multiple name="courseIds" defaultValue={Array.isArray(editing.teacher)?[]:Array.isArray((editing.teacher as RecordValue|undefined)?.specialties)?((editing.teacher as RecordValue).specialties as RecordValue[]).map((x)=>String(x.courseId)):[]} className="h-24 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{courses.data?.data.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}</>}<div className="flex justify-end gap-2 pt-2"><button type="button" onClick={()=>setEditing(null)} className="h-10 rounded-lg border border-slate-300 px-4 text-sm">Bekor qilish</button><button disabled={save.isPending} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50">{save.isPending?'SaqlanmoqdaвЂ¦':'Saqlash'}</button></div>{save.error&&<p className="text-sm text-red-700">{save.error.message}</p>}</form></section></div>}
    {changeActive.error&&<p className="text-sm text-red-700">{changeActive.error.message}</p>}
  </div></TranslationBoundary>;
}

