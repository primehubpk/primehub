'use client';

import { useCallback, useEffect, useState } from 'react';
import { Music2, Trash2, Upload, MessageCircle } from 'lucide-react';

type Track = { id: string; title: string; kind: 'song' | 'naat'; url: string; active: boolean };
type AdminComment = { id: string; productId: string; name: string; text: string; createdAt: string | null };

export default function PlayerAdminManager() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'song' | 'naat'>('naat');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/player', { cache: 'no-store', credentials: 'same-origin' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Load nahi ho saka.');
      setTracks(Array.isArray(data.tracks) ? data.tracks : []);
      setComments(Array.isArray(data.comments) ? data.comments : []);
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Load nahi ho saka.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function upload() {
    if (!file || !title.trim()) {
      setMessage('Naam likhein aur audio file chunein.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const form = new FormData();
      form.set('file', file);
      form.set('title', title.trim());
      form.set('kind', kind);
      const response = await fetch('/api/admin/player', { method: 'POST', body: form, credentials: 'same-origin' });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Upload nahi ho saka.');
      setTitle('');
      setFile(null);
      setMessage('Track add ho gaya. Player mein 2 minute ke andar nazar aayega.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload nahi ho saka.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(query: string) {
    if (!window.confirm('Pakka delete karna hai?')) return;
    const response = await fetch(`/api/admin/player?${query}`, { method: 'DELETE', credentials: 'same-origin' });
    const data = await response.json().catch(() => null);
    if (!response.ok) setMessage(data?.error || 'Delete nahi ho saka.');
    else await load();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-10">
      {message ? <p className="rounded-2xl bg-white px-4 py-3 text-xs font-bold text-[#E1352B] shadow-sm">{message}</p> : null}

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-black"><Music2 size={18} /> Player music</h2>
        <p className="mt-1 text-xs leading-5 text-black/50">
          Yahan se songs aur naats upload karein. Customer player mein Songs ya Naats chun sakta hai.
          Sirf wohi audio lagayein jis ke aap ke paas haq ya ijazat ho, warna copyright claim aa sakta hai.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px]">
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="Track ka naam" className="rounded-xl border border-black/10 px-3 py-3 text-sm" />
          <select value={kind} onChange={(event) => setKind(event.target.value === 'song' ? 'song' : 'naat')} className="rounded-xl border border-black/10 px-3 py-3 text-sm">
            <option value="naat">Naat</option>
            <option value="song">Song</option>
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.webm" onChange={(event) => setFile(event.target.files?.[0] || null)} className="text-xs" />
          <button type="button" onClick={upload} disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-[#14140F] px-4 py-3 text-xs font-black text-white disabled:opacity-50">
            <Upload size={14} /> {busy ? 'Upload ho raha hai...' : 'Upload track'}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-black/40">mp3, m4a, aac, ogg, wav ya webm, 15MB tak.</p>

        <div className="mt-5 space-y-2">
          {loading ? <p className="text-xs text-black/40">Loading...</p> : null}
          {!loading && !tracks.length ? <p className="text-xs text-black/40">Abhi koi track nahi hai.</p> : null}
          {tracks.map((track) => (
            <div key={track.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#F4F4F1] p-3">
              <span className="rounded-full bg-white px-2 py-1 text-[10px] font-black uppercase">{track.kind === 'naat' ? 'Naat' : 'Song'}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{track.title}</span>
              <audio controls preload="none" src={track.url} className="h-8 max-w-[220px]" />
              <button type="button" onClick={() => remove(`type=track&id=${encodeURIComponent(track.id)}`)} className="rounded-full bg-white p-2 text-[#E1352B]" aria-label="Delete track"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-black"><MessageCircle size={18} /> Player comments</h2>
        <p className="mt-1 text-xs leading-5 text-black/50">Naye comments upar hain. Kisi bhi comment ko delete kar sakte hain.</p>
        <div className="mt-4 space-y-2">
          {!loading && !comments.length ? <p className="text-xs text-black/40">Abhi koi comment nahi.</p> : null}
          {comments.map((comment) => (
            <div key={comment.id} className="flex items-start gap-3 rounded-2xl bg-[#F4F4F1] p-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black">{comment.name} <span className="font-medium text-black/35">· product {comment.productId}</span></p>
                <p className="mt-1 break-words text-sm">{comment.text}</p>
                {comment.createdAt ? <p className="mt-1 text-[10px] text-black/35">{new Date(comment.createdAt).toLocaleString()}</p> : null}
              </div>
              <button type="button" onClick={() => remove(`type=comment&id=${encodeURIComponent(comment.id)}&productId=${encodeURIComponent(comment.productId)}`)} className="rounded-full bg-white p-2 text-[#E1352B]" aria-label="Delete comment"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
