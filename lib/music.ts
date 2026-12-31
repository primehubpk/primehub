import 'server-only';
import { getAdminDb } from './firebaseAdmin';
import { read, upsert } from './db';

export type Track = { id: string; title: string; kind: 'song' | 'naat'; url: string; key: string };
const DOC = 'player_music';

/** Songs live in the settings table. Until the first change in the new admin, the old list is read. */
export async function getTracks(): Promise<Track[]> {
  const [saved] = await read<{ payload: { tracks?: Track[] } }>('settings', { select: 'payload', id: `eq.${DOC}`, limit: '1' }, { service: true });
  if (saved) return saved.payload.tracks ?? [];
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) return [];
  const old = await getAdminDb().collection('player_tracks').limit(50).get();
  return old.docs
    .filter((doc) => doc.get('active') !== false && doc.get('url'))
    .map((doc) => ({ id: doc.id, title: String(doc.get('title') ?? ''), kind: doc.get('kind') === 'naat' ? 'naat' : 'song', url: String(doc.get('url')), key: String(doc.get('r2Key') ?? '') }));
}

export const saveTracks = (tracks: Track[]) =>
  upsert('settings', { id: DOC, payload: { tracks }, authoritative_source: 'supabase', mirror_status: 'synced', updated_at: new Date().toISOString() });
