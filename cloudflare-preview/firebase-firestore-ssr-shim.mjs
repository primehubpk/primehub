// Preview-only server-rendering facade for the Firebase Web Firestore SDK.
// The browser bundle is NOT aliased and continues to use the real SDK.
// Server rendering never subscribes to live data or performs client writes.

const ref = (kind, args) => ({ __primehubPreviewFirestoreRef: true, kind, args });
const emptyDoc = () => ({
  id: '',
  exists: () => false,
  data: () => undefined,
  get: () => undefined,
  ref: null,
  metadata: { fromCache: true, hasPendingWrites: false },
});
const emptyQuery = () => ({
  docs: [],
  empty: true,
  size: 0,
  metadata: { fromCache: true, hasPendingWrites: false },
  forEach: () => {},
  docChanges: () => [],
});
const blockedWrite = (name) => Promise.reject(new Error(
  `Firebase Web Firestore writes are disabled during PrimeHub Cloudflare Preview SSR (${name}).`,
));

export function getFirestore() {
  return { __primehubPreviewFirestore: true };
}
export function doc(...args) { return ref('doc', args); }
export function collection(...args) { return ref('collection', args); }
export function query(...args) { return ref('query', args); }
export function where(...args) { return ref('where', args); }
export function orderBy(...args) { return ref('orderBy', args); }
export function limit(...args) { return ref('limit', args); }
export function startAt(...args) { return ref('startAt', args); }
export function startAfter(...args) { return ref('startAfter', args); }
export function endAt(...args) { return ref('endAt', args); }
export function endBefore(...args) { return ref('endBefore', args); }
export function onSnapshot() { return () => {}; }
export async function getDoc() { return emptyDoc(); }
export async function getDocs() { return emptyQuery(); }
export async function getCountFromServer() { return { data: () => ({ count: 0 }) }; }
export function serverTimestamp() { return { __primehubPreviewServerTimestamp: true }; }
export function increment(value) { return { __primehubPreviewIncrement: Number(value) || 0 }; }
export function arrayUnion(...values) { return { __primehubPreviewArrayUnion: values }; }
export function arrayRemove(...values) { return { __primehubPreviewArrayRemove: values }; }
export function deleteField() { return { __primehubPreviewDeleteField: true }; }
export function Timestamp(date = new Date()) { return date instanceof Date ? date : new Date(date); }
Timestamp.now = () => new Date();
Timestamp.fromDate = (date) => date;
Timestamp.fromMillis = (value) => new Date(value);
export function setDoc() { return blockedWrite('setDoc'); }
export function addDoc() { return blockedWrite('addDoc'); }
export function updateDoc() { return blockedWrite('updateDoc'); }
export function deleteDoc() { return blockedWrite('deleteDoc'); }
export function runTransaction() { return blockedWrite('runTransaction'); }
export function writeBatch() {
  return {
    set: () => { throw new Error('Firestore batch writes are disabled in Preview.'); },
    update: () => { throw new Error('Firestore batch writes are disabled in Preview.'); },
    delete: () => { throw new Error('Firestore batch writes are disabled in Preview.'); },
    commit: () => blockedWrite('writeBatch.commit'),
  };
}
