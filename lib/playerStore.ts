import 'server-only';
import { createHmac, randomUUID } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';

/*
 * Storage for the homepage shopping player (likes, comments, admin music/naat tracks).
 * - Cloudflare Workers (live site): D1 database `primehub-player`, binding PLAYER_DB.
 *   Firestore Admin cannot run on Workers, so the live site never touches Firestore here.
 * - Local `next dev` preview (no D1 binding): the original Firestore collections.
 */

export type PlayerCounts = { likes: number; comments: number };
export type PlayerComment = { id: string; name: string; text: string; createdAt: string | null; parentId: string | null; isAdmin: boolean };
export type PlayerFeedComment = { id: string; productId: string; name: string; text: string; createdAt: string | null };
export type PlayerTrack = { id: string; title: string; kind: 'song' | 'naat'; url: string; active: boolean; r2Key?: string | null };
export type NewComment = { productId: string; name: string; text: string; parentId: string | null; isAdmin: boolean; deviceHash: string; ipHash: string };

type D1Result<T> = { results?: T[] };
type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
};
type D1Database = { prepare(query: string): D1Statement; batch(statements: D1Statement[]): Promise<unknown[]> };

export class PlayerRateLimitError extends Error {}
export class PlayerNotFoundError extends Error {}

const HOUR_MS = 3_600_000;
const COMMENT_GAP_MS = 15_000;
const COMMENTS_PER_DEVICE_HOUR = 8;
// Many Pakistani mobile users share one carrier IP (CGNAT): keep IP limits generous; the per-device limits do the real work.
const COMMENTS_PER_IP_HOUR = 60;
const LIKES_PER_IP_HOUR = 400;

// Keyed hash (HMAC) with an existing server-only secret, so stored IP/device hashes cannot be reversed by brute force.
export function hashValue(value: string, purpose: string) {
  const key = process.env.SALAR_KEYS_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || 'primehub-player-local';
  return createHmac('sha256', key).update(`primehub-player:${purpose}:${value}`).digest('hex').slice(0, 24);
}

export function requestIpHash(request: Request) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  return hashValue(ip, 'ip');
}

async function d1(): Promise<D1Database | null> {
  if (process.env.PH_CLOUDFLARE_WORKER !== 'true') return null;
  const { env } = await getCloudflareContext({ async: true });
  const db = (env as typeof env & { PLAYER_DB?: D1Database }).PLAYER_DB;
  if (!db) throw new Error('PLAYER_DB binding is missing.');
  return db;
}

const nowIso = () => new Date().toISOString();

function isoOf(value: any): string | null {
  try {
    return value?.toDate?.()?.toISOString?.() || (value instanceof Date ? value.toISOString() : null);
  } catch {
    return null;
  }
}

/** Records one rate-limited action for this IP and throws when the hourly limit is reached (D1 only). */
async function takeIpQuota(db: D1Database, ipHash: string, kind: 'like' | 'comment', limit: number) {
  const now = Date.now();
  const row = await db.prepare('SELECT COUNT(*) AS n FROM player_rate WHERE ip_hash = ? AND kind = ? AND created_at > ?')
    .bind(ipHash, kind, now - HOUR_MS).first<{ n: number }>();
  if (Number(row?.n || 0) >= limit) throw new PlayerRateLimitError('rate');
  const statements = [db.prepare('INSERT INTO player_rate (ip_hash, kind, created_at) VALUES (?, ?, ?)').bind(ipHash, kind, now)];
  if (Math.random() < 0.02) statements.push(db.prepare('DELETE FROM player_rate WHERE created_at < ?').bind(now - 2 * HOUR_MS));
  await db.batch(statements);
}

// ----- counts / comments (public) ---------------------------------------------------------------

export async function getPlayerCounts(productId: string): Promise<PlayerCounts> {
  const db = await d1();
  if (db) {
    const row = await db.prepare('SELECT like_count, comment_count FROM player_counts WHERE product_id = ?').bind(productId).first<{ like_count: number; comment_count: number }>();
    return { likes: Math.max(0, Number(row?.like_count) || 0), comments: Math.max(0, Number(row?.comment_count) || 0) };
  }
  const data = (await getAdminDb().collection('player_engagement').doc(productId).get()).data() || {};
  return { likes: Math.max(0, Number(data.likeCount) || 0), comments: Math.max(0, Number(data.commentCount) || 0) };
}

export async function listPlayerComments(productId: string): Promise<PlayerComment[]> {
  const db = await d1();
  if (db) {
    const rows = await db.prepare('SELECT id, name, text, created_at, parent_id, is_admin FROM player_comments WHERE product_id = ? ORDER BY created_at DESC LIMIT 120')
      .bind(productId).all<{ id: string; name: string; text: string; created_at: string; parent_id: string | null; is_admin: number }>();
    return (rows.results || []).map((row) => ({ id: row.id, name: row.name, text: row.text, createdAt: row.created_at || null, parentId: row.parent_id || null, isAdmin: Number(row.is_admin) === 1 }));
  }
  const rows = await getAdminDb().collection('player_engagement').doc(productId).collection('comments').orderBy('createdAt', 'desc').limit(120).get();
  return rows.docs.map((doc) => {
    const row = doc.data() || {};
    return { id: doc.id, name: String(row.name || ''), text: String(row.text || ''), createdAt: isoOf(row.createdAt), parentId: row.parentId ? String(row.parentId) : null, isAdmin: row.isAdmin === true };
  });
}

/** Like or unlike once per device. Returns the new like count. */
export async function setPlayerLike(productId: string, deviceHash: string, ipHash: string, on: boolean): Promise<number> {
  const db = await d1();
  if (db) {
    await takeIpQuota(db, ipHash, 'like', LIKES_PER_IP_HOUR);
    const change = on
      ? db.prepare('INSERT OR IGNORE INTO player_likes (product_id, device_hash, created_at) VALUES (?, ?, ?)').bind(productId, deviceHash, nowIso())
      : db.prepare('DELETE FROM player_likes WHERE product_id = ? AND device_hash = ?').bind(productId, deviceHash);
    // Recount instead of +1/-1 so the stored number can never drift.
    const recount = db.prepare(`INSERT INTO player_counts (product_id, like_count) VALUES (?1, (SELECT COUNT(*) FROM player_likes WHERE product_id = ?1))
      ON CONFLICT(product_id) DO UPDATE SET like_count = excluded.like_count`).bind(productId);
    await db.batch([change, recount]);
    return (await getPlayerCounts(productId)).likes;
  }
  const fs = getAdminDb();
  const ref = fs.collection('player_engagement').doc(productId);
  const likeRef = ref.collection('likes').doc(deviceHash);
  return fs.runTransaction(async (tx) => {
    const [engagement, like] = await Promise.all([tx.get(ref), tx.get(likeRef)]);
    let count = Math.max(0, Number(engagement.data()?.likeCount) || 0);
    if (on && !like.exists) { tx.set(likeRef, { at: new Date() }); count += 1; tx.set(ref, { likeCount: count }, { merge: true }); }
    else if (!on && like.exists) { tx.delete(likeRef); count = Math.max(0, count - 1); tx.set(ref, { likeCount: count }, { merge: true }); }
    return count;
  });
}

/** Adds a comment or one-level reply. Customer comments are rate limited per device and per IP. */
export async function addPlayerComment(input: NewComment): Promise<PlayerComment> {
  const createdAt = nowIso();
  const db = await d1();
  if (db) {
    if (!input.isAdmin) {
      const since = new Date(Date.now() - HOUR_MS).toISOString();
      const device = await db.prepare('SELECT COUNT(*) AS n, MAX(created_at) AS last FROM player_comments WHERE device_hash = ? AND created_at > ?')
        .bind(input.deviceHash, since).first<{ n: number; last: string | null }>();
      if (Number(device?.n || 0) >= COMMENTS_PER_DEVICE_HOUR) throw new PlayerRateLimitError('device');
      if (device?.last && Date.now() - Date.parse(device.last) < COMMENT_GAP_MS) throw new PlayerRateLimitError('gap');
      await takeIpQuota(db, input.ipHash, 'comment', COMMENTS_PER_IP_HOUR);
    }
    let parentId: string | null = null;
    if (input.parentId) {
      const parent = await db.prepare('SELECT id, parent_id FROM player_comments WHERE id = ? AND product_id = ?').bind(input.parentId, input.productId)
        .first<{ id: string; parent_id: string | null }>();
      if (!parent) throw new PlayerNotFoundError('parent');
      parentId = parent.parent_id || parent.id; // replies stay one level deep
    }
    const id = randomUUID().replace(/-/g, '').slice(0, 20);
    await db.batch([
      db.prepare('INSERT INTO player_comments (id, product_id, parent_id, name, text, is_admin, device_hash, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, input.productId, parentId, input.name, input.text, input.isAdmin ? 1 : 0, input.deviceHash, input.ipHash, createdAt),
      recountComments(db, input.productId),
    ]);
    return { id, name: input.name, text: input.text, createdAt, parentId, isAdmin: input.isAdmin };
  }
  const fs = getAdminDb();
  const ref = fs.collection('player_engagement').doc(input.productId);
  let parentId: string | null = null;
  if (input.parentId) {
    const parent = await ref.collection('comments').doc(input.parentId).get();
    if (!parent.exists) throw new PlayerNotFoundError('parent');
    parentId = parent.data()?.parentId ? String(parent.data()?.parentId) : input.parentId;
  }
  const commentRef = ref.collection('comments').doc();
  const payload = { productId: input.productId, name: input.name, text: input.text, createdAt: new Date(createdAt), parentId, isAdmin: input.isAdmin, device: input.deviceHash };
  const batch = fs.batch();
  batch.set(commentRef, payload);
  batch.set(fs.collection('player_comment_feed').doc(commentRef.id), payload);
  batch.set(ref, { commentCount: FieldValue.increment(1) }, { merge: true });
  await batch.commit();
  return { id: commentRef.id, name: input.name, text: input.text, createdAt, parentId, isAdmin: input.isAdmin };
}

function recountComments(db: D1Database, productId: string) {
  return db.prepare(`INSERT INTO player_counts (product_id, comment_count) VALUES (?1, (SELECT COUNT(*) FROM player_comments WHERE product_id = ?1))
    ON CONFLICT(product_id) DO UPDATE SET comment_count = excluded.comment_count`).bind(productId);
}

// ----- admin ----------------------------------------------------------------------------------

export async function listPlayerTracks(activeOnly: boolean): Promise<PlayerTrack[]> {
  const db = await d1();
  if (db) {
    const rows = await db.prepare(`SELECT id, title, kind, url, active, r2_key FROM player_tracks ${activeOnly ? 'WHERE active = 1' : ''} ORDER BY created_at DESC LIMIT 200`)
      .all<{ id: string; title: string; kind: string; url: string; active: number; r2_key: string | null }>();
    return (rows.results || []).map((row) => ({ id: row.id, title: row.title, kind: row.kind === 'naat' ? 'naat' : 'song', url: row.url, active: Number(row.active) === 1, r2Key: row.r2_key }));
  }
  const rows = await getAdminDb().collection('player_tracks').orderBy('createdAt', 'desc').limit(200).get();
  return rows.docs
    .map((doc) => { const row = doc.data() || {}; return { id: doc.id, title: String(row.title || ''), kind: row.kind === 'naat' ? 'naat' : 'song', url: String(row.url || ''), active: row.active !== false, r2Key: row.r2Key ? String(row.r2Key) : null } as PlayerTrack; })
    .filter((track) => !activeOnly || track.active);
}

export async function addPlayerTrack(track: { title: string; kind: 'song' | 'naat'; url: string; r2Key: string }): Promise<PlayerTrack> {
  const db = await d1();
  if (db) {
    const id = randomUUID().replace(/-/g, '').slice(0, 20);
    await db.prepare('INSERT INTO player_tracks (id, title, kind, url, r2_key, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
      .bind(id, track.title, track.kind, track.url, track.r2Key, nowIso()).run();
    return { id, title: track.title, kind: track.kind, url: track.url, active: true, r2Key: track.r2Key };
  }
  const ref = getAdminDb().collection('player_tracks').doc();
  await ref.set({ title: track.title, kind: track.kind, url: track.url, r2Key: track.r2Key, active: true, createdAt: new Date() });
  return { id: ref.id, title: track.title, kind: track.kind, url: track.url, active: true, r2Key: track.r2Key };
}

/** Deletes a track row and returns its R2 key (if known) so the caller can remove the audio file. */
export async function deletePlayerTrack(id: string): Promise<string | null> {
  const db = await d1();
  if (db) {
    const row = await db.prepare('SELECT r2_key FROM player_tracks WHERE id = ?').bind(id).first<{ r2_key: string | null }>();
    if (!row) throw new PlayerNotFoundError('track');
    await db.prepare('DELETE FROM player_tracks WHERE id = ?').bind(id).run();
    return row.r2_key || null;
  }
  const ref = getAdminDb().collection('player_tracks').doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new PlayerNotFoundError('track');
  await ref.delete();
  return snap.data()?.r2Key ? String(snap.data()?.r2Key) : null;
}

export async function listRecentPlayerComments(limit = 60): Promise<PlayerFeedComment[]> {
  const db = await d1();
  if (db) {
    const rows = await db.prepare('SELECT id, product_id, name, text, created_at FROM player_comments ORDER BY created_at DESC LIMIT ?').bind(limit)
      .all<{ id: string; product_id: string; name: string; text: string; created_at: string }>();
    return (rows.results || []).map((row) => ({ id: row.id, productId: row.product_id, name: row.name, text: row.text, createdAt: row.created_at || null }));
  }
  const rows = await getAdminDb().collection('player_comment_feed').orderBy('createdAt', 'desc').limit(limit).get();
  return rows.docs.map((doc) => { const row = doc.data() || {}; return { id: doc.id, productId: String(row.productId || ''), name: String(row.name || ''), text: String(row.text || ''), createdAt: isoOf(row.createdAt) }; });
}

/** Deletes a comment together with its replies and recounts the product's comments. */
export async function deletePlayerComment(productId: string, id: string): Promise<void> {
  const db = await d1();
  if (db) {
    const row = await db.prepare('SELECT id FROM player_comments WHERE id = ? AND product_id = ?').bind(id, productId).first();
    if (!row) throw new PlayerNotFoundError('comment');
    await db.batch([
      db.prepare('DELETE FROM player_comments WHERE product_id = ? AND (id = ? OR parent_id = ?)').bind(productId, id, id),
      recountComments(db, productId),
    ]);
    return;
  }
  const fs = getAdminDb();
  const ref = fs.collection('player_engagement').doc(productId);
  const target = await ref.collection('comments').doc(id).get();
  if (!target.exists) throw new PlayerNotFoundError('comment');
  const replies = await ref.collection('comments').where('parentId', '==', id).get();
  const batch = fs.batch();
  for (const doc of [target, ...replies.docs]) {
    batch.delete(ref.collection('comments').doc(doc.id));
    batch.delete(fs.collection('player_comment_feed').doc(doc.id));
  }
  batch.set(ref, { commentCount: FieldValue.increment(-(1 + replies.size)) }, { merge: true });
  await batch.commit();
}
