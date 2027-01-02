const CDN = 'https://images.primehubmall.com';
const OLD_CDN = 'https://pub-157b90419bf04016bdea666e4cbce181.r2.dev';

/** Every photo is asked for on one address, so the phone opens one connection and caches once. */
export function photoUrl(value: unknown): string {
  const url = String(value ?? '').trim();
  if (url.startsWith(`${OLD_CDN}/`)) return CDN + url.slice(OLD_CDN.length);
  return /^https:\/\//.test(url) || url.startsWith('/') ? url : '';
}

/** The same file on the second address, tried once when the first fails. */
export function backupPhotoUrl(url: string) {
  return url.startsWith(`${CDN}/`) ? OLD_CDN + url.slice(CDN.length) : '';
}

/** Photos in this folder were sent by the admin page in two sizes: name.webp, and name-s.webp for the cards. */
export const DUO = 'duo';
const PAIR = new RegExp(`(/products/${DUO}/[^/?#]+)\\.(webp|jpg)$`);

/** The small copy of a photo for a card on a phone, when there is one. Else the photo itself. */
export const smallPhoto = (url: string) => url.replace(PAIR, '$1-s.$2');
/** The photo that a small copy was made from. */
export const fullPhoto = (url: string) => url.replace(new RegExp(`(/products/${DUO}/[^/?#]+)-s\\.(webp|jpg)$`), '$1.$2');
