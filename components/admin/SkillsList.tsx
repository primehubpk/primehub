'use client';

import { useEffect, useRef, useState } from 'react';
import Sheet from '@/components/store/Sheet';
import type { SkillForm } from '@/lib/skills';
import { call, say, uploadPhoto } from './api';
import { Label, Notice } from './ui';

const NEW: SkillForm = { id: '', title: '', text: '', whatsapp: '', photo: '', active: true, order: 99 };

/** Prime Skills: Quran classes and websites. Add, change, hide or remove one. */
export default function SkillsList() {
  const [skills, setSkills] = useState<SkillForm[]>([]);
  const [editing, setEditing] = useState<SkillForm | null>(null);
  const [error, setError] = useState('');
  const load = () => call<{ skills: SkillForm[] }>('skills').then((data) => setSkills(data.skills)).catch((problem) => setError(say(problem)));
  useEffect(() => { void load(); }, []);
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl">Prime Skills</h2>
      <Notice text={error} bad />
      <ul className="divide-y divide-line">
        {skills.map((skill) => (
          <li key={skill.id}>
            <button type="button" onClick={() => setEditing(skill)} className="flex w-full items-center gap-3 py-2 text-left">
              {/* eslint-disable-next-line @next/next/no-img-element -- small admin preview */}
              <img src={skill.photo} alt="" className="aspect-[4/3] w-20 shrink-0 rounded-lg bg-line/40 object-contain" />
              <span className="min-w-0 flex-1 font-semibold">{skill.title}{!skill.active && <span className="block text-sm font-normal text-muted">Chupi hui</span>}</span>
              <span className="font-bold text-rani">Badlein</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn-line" onClick={() => setEditing(NEW)}>Nayi service lagayein</button>
      {editing && <Editor start={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); void load(); }} />}
    </section>
  );
}

function Editor({ start, onClose, onDone }: { start: SkillForm; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); try { await work(); } catch (problem) { setError(say(problem)); } finally { setBusy(false); } };
  return (
    <Sheet title={start.id ? 'Service badlein' : 'Nayi service'} onClose={onClose} footer={<button type="button" className="btn-rani w-full" disabled={busy} onClick={() => run(async () => { await call('skills', 'POST', form); onDone(); })}>{busy ? 'Ho raha hai...' : 'Save karein'}</button>}>
      <div className="space-y-5">
        <Notice text={error} bad />
        <Label text="Naam"><input value={form.title} maxLength={80} onChange={(event) => setForm({ ...form, title: event.target.value })} className="field" /></Label>
        <Label text="Do line mein batayein"><textarea rows={3} maxLength={300} value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} className="field py-3" /></Label>
        <Label text="WhatsApp number"><input type="tel" value={form.whatsapp} onChange={(event) => setForm({ ...form, whatsapp: event.target.value })} className="field tabular-nums" /></Label>
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- small admin preview */}
          {form.photo && <img src={form.photo} alt="" className="aspect-[4/3] w-28 rounded-lg bg-line/40 object-contain" />}
          <button type="button" className="btn-line" disabled={busy} onClick={() => file.current?.click()}>Photo chunein</button>
          <input ref={file} type="file" accept="image/*" hidden aria-label="Service ki photo" onChange={(event) => {
            const chosen = event.target.files?.[0];
            event.target.value = '';
            if (chosen) void run(async () => { const { url } = await uploadPhoto(chosen); setForm((before) => ({ ...before, photo: url })); });
          }} />
        </div>
        <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} className="size-5 accent-rani" />Site par dikhayein</label>
        {start.id && <button type="button" disabled={busy} className="btn w-full text-rani-dark" onClick={() => (sure ? run(async () => { await call('skills', 'DELETE', { id: start.id }); onDone(); }) : setSure(true))}>{sure ? 'Pakka delete karein' : 'Delete'}</button>}
      </div>
    </Sheet>
  );
}
