import { searchName } from './details';
import { slugify } from './text';

/**
 * Products that belong together and are offered inside each other: "Kaun sa kangan set?" and
 * "Kaun sa rang?" (Junaid, 2 Jan 2027). Every design keeps its own post; here it is also a choice
 * in the posts of its kind. The deal boxes have a list of their own in lib/dealBoxes.ts.
 */

/** His new kind: bangles with moti or ghungroo kangan at their sides, sold as a set. */
export const KANGAN_SET = 'Fancy Kangan Set';
export const KANGAN_SLUG = slugify(KANGAN_SET);

/** The sets picked from their photos, with the short name each has as a choice. They were saved as metal bangles. */
const KANGAN: Record<string, string> = {
  nYMAhke3ztkxFUNW4PJC: 'Ghungroo Velvet', // PH-313
  glXie0rmjiLZOxYWEuTF: 'Rainbow Moti', // PH-449
  SvBo8kZ4uSahs8sfYkKW: 'Golden Nag Gajra', // PH-391
  KddH7FyW6Whu9zONs6rE: 'Gajra Tray', // PH-390
  '19KDgZopuaHXHTz2mRPg': 'Velvet Gajra', // PH-72
  eOhdSmFle3lwypjeGAjk: 'Velvet Moti', // PH-73
  hGvn1fqMi7kXUL3ixMez: 'Velvet Golden', // PH-74
  dZ4VW2d65Q2NqpNNFBOR: 'Velvet Gift Box', // PH-112
  yALKrp394oA4Wj5IYWG7: 'Velvet Sada', // PH-125
  ONcngni47ciruZWjpwYN: 'Nag Gajra', // PH-111
  '5So6Tfxw1d7JvDktKiB6': 'Moti Kara', // PH-107
  O1FHb5GBw57AVyqtY1EO: 'Moti Latkan', // PH-201
  og5I9TJOf4UKZK628Lxj: 'Laal Ghungroo', // PH-110
  '1jGmUwk7bm8spKICl1sk': 'Laal Velvet', // PH-108
  HjPLLRQZwglqUVIL1dFb: 'Golden Gajra', // PH-137
  T2Mc6bylOdGs9QN4VhSM: 'Safaid Golden', // PH-136
  '3ENAvVdQY4ccnhN4EbSs': 'Moti Border', // PH-130
  NhPDUmWpULZzqGPu7DKV: 'Moti Phool', // PH-129
  w0lRz90oDyajACjP9mkf: 'Silver Ghungroo', // PH-128
  TxAYn4VahpC9T7Tq4tQS: 'Golden Silver', // PH-337
  'bogo-ec7142d35a946517e019': 'Silver Moti', // PH-475
  'bogo-eaefa3b3d526bc675095': 'Golden Moti', // PH-474
  'bogo-4dcd45b1d7107b2a176f': 'Moti Kangan', // PH-458
  K1PdFAHUGtPhZ7QnXzOy: 'Safaid Moti', // PH-134
  ecQ70cYzUN3YP6uPn1hr: 'Kala Moti', // PH-127
};
/** The set whose photo stands for the whole kind. */
export const KANGAN_COVER = 'glXie0rmjiLZOxYWEuTF';
const WAS = 'metal-bangles';

/**
 * The kind a product is shown under. One of the sets above moves to the new kind until the admin
 * has saved a category for it: then that one counts.
 */
export const placeOf = (row: { id: string; category?: unknown; placed?: unknown }) => {
  const saved = String(row.category ?? '').trim();
  return KANGAN[row.id] && row.placed !== true && slugify(saved) === WAS ? KANGAN_SET : saved;
};

/** One design in other colours, each line one design. Only what is the same in its photos but for the colour. */
const COLOURS: Array<Record<string, string>> = [
  { 'ph-new-20261124-bridal-kalire': 'Laal', 'ph-new-20261124-bridal-kalire-mehroon': 'Mehroon' }, // PH-481, 482
  { '8kAMEinEGzcs6Uyy219F': 'Golden', eBeT3Hkd8VgSOPn60TQB: 'Silver', yAWYdqSHnBCmTke2N3kc: 'Rangeen' }, // PH-58, 59, 57
  { lMqgS60NwHVCXzEovETy: 'Golden', JZyFRYkSZYxOO3QUNdsh: 'Silver', djYHWgz8P6Xkn3IdEDOl: 'Rangeen' }, // PH-64, 65, 62
  { cbkcoooRroliarjUvjX5: 'Silver', gkNHHRi8kuUP9MqYsgcv: 'Kala', PL3nrUpzIDVjH5daKdA9: 'Laal', DxwtMxX0NCVmB8d4ZAuV: 'Rose gold', l35tZv3YJSSobFnBIbFi: 'Rangeen' }, // PH-67, 68, 69, 66, 70
  { LMq9x8etsCAMEnCQeC8C: 'Golden', '5jjKk33zaLSV50uYCsJS': 'Silver', jAuGArwbT0hVS7ghQPvF: 'Rangeen' }, // PH-90, 89, 88
  { pThZUxCDJkz7SpYNw89N: 'Golden', ENjCRvtGLwcLyrBnqax5: 'Silver' }, // PH-101, 104
  { qo0hungtI6rB4EQIvTdP: 'Golden', etu1ALYGmJ2XiCj57zyL: 'Silver' }, // PH-102, 103
  { rNqSzI6QFeQXw8GkkeU3: 'Golden', iYNZDt83jlhxqC48lB2q: 'Silver' }, // PH-121, 122
  { T2SP2EwG5jfgHX865ieU: 'Golden', XsrhUWcfqBcO7Z7zWsJQ: 'Silver' }, // PH-123, 124
  { ZiFp6qmYAmUZkkFtFlGU: 'Golden', ver43qtkkTKE3Cde1xEz: 'Silver', vl5jGpTZdz6ypAJ6KeiJ: 'Moti' }, // PH-138, 139, 140
  { 'bogo-7bc0702a3b143ba7539c': 'Golden', 'bogo-1caca5f62d08bc10d8ea': 'Silver', 'bogo-a9b3352c422e66753164': 'Moti' }, // PH-464, 451, 469
  { kzp6S9ozoBrhX74SSqIC: 'Golden', '56fshGO0JQDX5x98G4pP': 'Silver', LRAHEoKejX8L3lPEu807: 'Moti' }, // PH-398, 399, 397
  { 'bogo-01868f44de090f40c73f': 'Golden', 'bogo-bd9e67ca377c3fee2a83': 'Silver' }, // PH-450, 470
  { 'bogo-29b512540586f8fc16ed': 'Golden', 'bogo-7545fe46334cb5588315': 'Silver' }, // PH-454, 462
  { I00SQpiXu2ZYrFuaeYtZ: 'Golden', XEkTJmwzmcg0W27mOydT: 'Silver' }, // PH-400, 388
  { BhQtadVwNHk5tAK1Pnl1: 'Golden', zRaIFebTlySvuPLiEMLg: 'Silver', '24q893lFUx0t4RjAHbhm': 'Rangeen' }, // PH-393, 394, 392
  { fNKjk7J2iai73oCaJR09: 'Safaid', rMrJ5ypWX8Byvwxw0YKF: 'Rangeen' }, // PH-379, 380
  { FlBvnWAIfv8izjWRfvm3: 'Golden', FVUr3n5y7xUDxv4MNoVv: 'Silver' }, // PH-374, 370
  { s2A5Q9BMLjPbgRxgrmxE: 'Golden', '9IhlDwAUAX1QJLaUmYdW': 'Silver' }, // PH-352, 349
  { PZiPhIJ48sFfxEbKELLW: 'Golden', Y2BX9QrggsQ5JvoTWjMx: 'Silver', KmPBBooO2eNsIXj6HmZ7: 'Rangeen' }, // PH-373, 371, 361
  { K0iI8E5QB4AJ5rDnSdG4: 'Silver', kM9NVcAUgZPyNoppykbc: 'Rangeen' }, // PH-357, 355
  { TtZ8Zka8RJVCrADlTudg: 'Golden', t39ACKuVAzb1mh914l38: 'Silver' }, // PH-402, 403
  { 'bogo-ball-bead-gold-20261116': 'Golden', 'bogo-ball-bead-silver-20261116': 'Silver' }, // PH-479, 480
  { 'bogo-6853c3e54d2a6ec8b09d': 'Golden', 'bogo-f885a51660ab08b0a539': 'Silver' }, // PH-461, 476
  { '0ZBmMGWL1aa5JVfjWIlf': 'Golden', hypFjEGZX2C90V1iv9EI: 'Silver' }, // PH-345, 344
  { WMZ1owy1wmXxbe1MEGM5: 'Golden', '07gTOvC8i0BXe82IuWPQ': 'Silver', IxiSW7K76CShy06uFzI1: 'Rangeen' }, // PH-306, 307, 305
  { '7cRf0lokhLsuW35MP68a': 'Golden', '6eMAF2J2yxyzHN4MwsCP': 'Silver', R1PHiMZAsq8OTi0qXEjb: 'Laal', RCk2KDqBJpNNNoGb5MZy: 'Kala', '59gMM2JhYu67H4B1PA8W': 'Rangeen' }, // PH-304, 302, 301, 303, 300
  { fIZcCjdP30z9Cr8kfSlO: 'Copper', y8iGYcFWWzkn2Kf5L4YU: 'Brown', l1at4nNAeiBcL3wwuT80: 'Neela', szxnhvZTP1zOVBN5DU51: 'Hara' }, // PH-25, 27, 26, 28
  { OMpIRMaEzBY908EqMl8t: 'Golden', kyo8Lh8cqNiSMfoWD6I0: 'Silver', DYWcKKujHIRWKKvyoaZd: 'Do Rang' }, // PH-422, 419, 421
  { '7vGtYyo7J8KdY8P6idZo': 'Safaid', P0Em9WxcQgWQxYjAsHfa: 'Laal' }, // PH-245, 246
  { '5iSzYC4GG9VktiqQEiMG': 'Laal', LkRBh9gv0M3g63Y2mPwV: 'Hara' }, // PH-271, 272
  { XcBHYxLH6FvNNQqsurJE: 'Laal', m3kCxT0qIyXVvP531L2v: 'Kala', mKAvJ7MGIJ1ob25UbuW6: 'Safaid' }, // PH-282, 285, 273
  { ZCgP5d5p7eUgOb0hOCgk: 'Silver', vRj5HD5oXvRty0IT8EVF: 'Rangeen' }, // PH-260, 261
  { MOuFuoiKT0uANYMvSf70: 'Rangeen', '6c0GORBO7guyhisg3CVV': 'Brown' }, // PH-263, 264
  { H3qm7AtEcpvF6NJJjZu3: 'Silver', ZFyXmXxyNpg1L1TVFCkT: 'Golden', UTtZpLNpEfUYy91IrSGX: 'Mehroon' }, // PH-425, 426, 427
  { E8baZ44nfsR0mN8oR2Yw: 'Copper', f6ENF1GAqk5LHwyPQhiL: 'Golden', JXV9zqKoY6xYNMJc5k4j: 'Silver', UaDcXPt8kqzhfxowZMMY: 'Rangeen' }, // PH-155, 157, 156, 158
  { UulJn467XG7vONteZlNo: 'Copper', SNfDNd9W7KHhoTvBaAhf: 'Golden', aSviwV82O25MKhIfC0vK: 'Silver', McLqjM6TgTyfHqqzJvic: 'Rangeen' }, // PH-95, 96, 94, 97
  // Second look at every photo, same day.
  { dNszcrOjcvEOtwHdsjKg: 'Mehroon', XissH5yS2REaRDZNzIFt: 'Laal', ZtPbaJHdWkKTRVYfEbKK: 'Golden', UG25nFnMnWjgxoNqQtQF: 'Safaid' }, // PH-113, 114, 116, 117
  { wERl8cOnQXJrtWOwQSFL: 'Silver', '9QS2AHw85tSvHfhsfaGo': 'Golden' }, // PH-423, 424
  { RupPgVXCaeNh1ErorQlm: 'Moti', '0i86v9UJms2Tf5tAMOky': 'Silver' }, // PH-447, 448
  { '5UQzYhN5tLjgdXgfaofC': 'Golden', c2d4FpIJiDq7MS0UPtCY: 'Silver' }, // PH-75, 76
  { s8owZhKX3L5DpjtOkmIZ: 'Golden', I0qQTPHljUpCT53r5s2X: 'Silver', '0flhAktfpHwGOqTcOLif': 'Kala' }, // PH-384, 381, 385
  { 'bogo-36c958362804f8aff2c3': 'Golden Rangeen', 'bogo-fec9cb81e5e801c44c5e': 'Silver Rangeen' }, // PH-456, 478
  { kvZg3zJ3RCXXXzfwHoA9: 'Golden', zKPK7Cn8ZFCcbPraA3aB: 'Silver' }, // PH-395, 396
  { GgnGIt2C9NVMKIYhAuak: 'Golden Rangeen', CCFXUuTFPu2zaFDitdmf: 'Kala Rangeen' }, // PH-78, 92
  { TZfnQPGYO24tWa8pjxwo: 'Laal Rangeen', X7tJV8m5CGkSe7sY27et: 'Safaid Rangeen' }, // PH-55, 56
  { Qv3coywg2dVfdoEPauXe: 'Mix Rang', yVgbh1UvwZbAqGCizC2u: '12 Rang' }, // PH-60, 61
  { '8Kkac1S0vsyBhsAhuvcK': 'Silver', lp9ETFsb6zoAfBrB2mGq: 'Golden' }, // PH-256, 257
  { yc54kxRrGgWjWfuTYAWg: 'Laal', vWoDOcghIw0RLg0qyBsz: 'Safaid' }, // PH-274, 275
  { NHPpgspSJ0shxKnGcZYi: 'Golden', '0eytzIZw0joIFb7ZrWmM': 'Silver' }, // PH-341, 343
];

const ORDER = new Map([...Object.keys(KANGAN), ...COLOURS.flatMap((design) => Object.keys(design))].map((id, index) => [id, index]));
/** A set that was added later stands before the others, because it is new. */
export const familyOrder = (id: string) => ORDER.get(id) ?? -1;

/** What a product is a choice of: the kangan sets, or one design in its colours. */
export function familyOf(id: string, category: string, title: string): { key: string; name: string } | undefined {
  if (slugify(category) === KANGAN_SLUG) return { key: 'kangan', name: KANGAN[id] ?? (searchName(title) || 'Kangan Set') };
  const at = COLOURS.findIndex((design) => design[id]);
  return at < 0 ? undefined : { key: `rang-${at}`, name: COLOURS[at][id] };
}
