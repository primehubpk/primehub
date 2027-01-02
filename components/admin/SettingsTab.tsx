'use client';

import { Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Track } from '@/lib/music';
import type { Settings } from '@/lib/types';
import { markAdmin } from '@/lib/adminNumbers';
import { call, say } from './api';
import SkillsList from './SkillsList';
import { Label, Notice } from './ui';

export default function SettingsTab() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call<{ settings: Settings; tracks: Track[] }>('settings').then((data) => { setSettings(data.settings); setTracks(data.tracks); }).catch((problem) => setError(say(problem)));
  }, []);

  if (!settings) return <><h1 className="heading">Settings</h1><div className="mt-4"><Notice text={error} bad />{!error && <p className="py-10 text-center text-muted">Settings aa rahi hain...</p>}</div></>;
  const set = (change: Partial<Settings>) => { setSettings({ ...settings, ...change }); setMessage(''); };
  const policy = (name: keyof Settings['policies']) => ({ value: settings.policies[name], onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => set({ policies: { ...settings.policies, [name]: event.target.value } }), rows: 6, className: 'field py-3' });

  return (
    <div className="space-y-10">
      <form
        className="space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true); setError(''); setMessage('');
          try { await call('settings', 'PUT', { settings }); setMessage('Settings save ho gayin.'); } catch (problem) { setError(say(problem)); } finally { setBusy(false); }
        }}
      >
        <h1 className="heading">Settings</h1>
        <Label text="WhatsApp number"><input type="tel" value={settings.whatsapp} onChange={(event) => set({ whatsapp: event.target.value })} className="field tabular-nums" /></Label>
        <div className="grid grid-cols-2 gap-3">
          <Label text="Delivery (Rs)"><input type="number" inputMode="numeric" min={0} value={settings.delivery.charge} onChange={(event) => set({ delivery: { ...settings.delivery, charge: Number(event.target.value) } })} className="field tabular-nums" /></Label>
          <Label text="Kitni par free"><input type="number" inputMode="numeric" min={0} value={settings.delivery.freeFrom} onChange={(event) => set({ delivery: { ...settings.delivery, freeFrom: Number(event.target.value) } })} className="field tabular-nums" /></Label>
        </div>
        <p className="!mt-1 text-sm text-muted">Free delivery band karni ho to 0 likhein.</p>
        <label className="flex min-h-[56px] cursor-pointer items-center justify-between gap-4 rounded-xl bg-white px-4 py-3 ring-1 ring-line">
          <span><span className="block font-bold">Ghoomne wala 3D rod</span><span className="text-sm text-muted">Home ke upar. Band ho to seedha design nazar aate hain.</span></span>
          <input type="checkbox" role="switch" checked={settings.rod} onChange={(event) => set({ rod: event.target.checked })} className="switch" />
        </label>
        <Label text="Sab se upar ki patti" hint="Khali ho to nahi dikhti"><input value={settings.announcement} maxLength={140} onChange={(event) => set({ announcement: event.target.value })} className="field" /></Label>
        <Label text="Dukaan ka pata"><textarea rows={3} value={settings.address} onChange={(event) => set({ address: event.target.value })} className="field py-3" /></Label>
        <details className="rounded-xl bg-white p-4 ring-1 ring-line">
          <summary className="cursor-pointer font-bold">Policy ke safhe</summary>
          <div className="mt-4 space-y-5">
            <Label text="Wapsi"><textarea {...policy('returns')} /></Label>
            <Label text="Privacy"><textarea {...policy('privacy')} /></Label>
            <Label text="Terms"><textarea {...policy('terms')} /></Label>
          </div>
        </details>
        <Notice text={message} />
        <Notice text={error} bad />
        <button type="submit" disabled={busy} className="btn-main w-full">{busy ? 'Save ho raha hai...' : 'Save karein'}</button>
      </form>
      <SkillsList />
      <Music tracks={tracks} onChange={setTracks} />
      <Password />
      <button type="button" className="btn-line w-full" onClick={async () => { await call('session', 'DELETE').catch(() => undefined); markAdmin(false); window.location.reload(); }}>Logout</button>
    </div>
  );
}

function Music({ tracks, onChange }: { tracks: Track[]; onChange: (tracks: Track[]) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (next: Track[]) => { await call('settings', 'PUT', { tracks: next }); onChange(next); };
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); try { await work(); } catch (problem) { setError(say(problem)); } finally { setBusy(false); } };
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl">Dekhein ke gaane aur naat</h2>
      <ul className="divide-y divide-line">
        {tracks.map((track) => (
          <li key={track.id} className="flex items-center gap-3 py-2"><p className="min-w-0 flex-1 truncate font-semibold">{track.title}</p><audio controls preload="none" src={track.url} className="h-10 w-36" /><button type="button" aria-label={`${track.title} hatayein`} disabled={busy} onClick={() => run(() => save(tracks.filter((item) => item !== track)))} className="grid size-11 place-items-center text-mor-dark"><Trash2 size={18} aria-hidden="true" /></button></li>
        ))}
      </ul>
      {!tracks.length && <p className="text-muted">Abhi koi awaaz nahi lagi.</p>}
      <Notice text={error} bad />
      <button type="button" className="btn-line" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Ho raha hai...' : 'Gaana ya naat lagayein'}</button>
      <p className="text-sm text-muted">MP3, 4 MB tak.</p>
      <input ref={file} type="file" accept="audio/*" hidden aria-label="Awaaz ki file" onChange={(event) => {
        const chosen = event.target.files?.[0];
        event.target.value = '';
        if (!chosen) return;
        void run(async () => {
          const form = new FormData();
          form.append('file', chosen);
          const saved = await call<{ key: string; url: string }>('upload', 'POST', form);
          await save([{ id: saved.key, title: chosen.name.replace(/\.\w+$/, ''), kind: 'song', url: saved.url, key: saved.key }, ...tracks]);
        });
      }} />
    </section>
  );
}

function Password() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setMessage(''); setError('');
        try { await call('password', 'POST', { current, next }); setMessage('Password badal gaya.'); setCurrent(''); setNext(''); } catch (problem) { setError(say(problem)); }
      }}
    >
      <h2 className="font-display text-2xl">Password badlein</h2>
      <Label text="Purana password"><input type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} className="field" /></Label>
      <Label text="Naya password"><input type="password" autoComplete="new-password" minLength={8} value={next} onChange={(event) => setNext(event.target.value)} className="field" /></Label>
      <Notice text={message} />
      <Notice text={error} bad />
      <button type="submit" className="btn-line" disabled={!current || !next}>Badlein</button>
    </form>
  );
}
