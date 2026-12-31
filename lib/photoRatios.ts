/**
 * Width / height (x100) of the product photos that are not square, measured on every
 * file in the photo store on 31 Dec 2026. The key is a short hash of the file's path.
 * Newer uploads carry their size with the product, so this list never needs to grow.
 */
const RATIOS: Record<number, string> = {
  33: '10zqyw7 kfn6fu',
  37: 'kleh17 1r5j1kf 7sv58d xpuz95',
  45: 'ie76gz 1ibzavs iygdt9 73vk10 16drflw 1omy3w1',
  46: 'mwowc ts3xsm cpt43i s5m3z5 1xjykk0 3flgts 8h1qy0',
  54: '1uxnojm',
  55: '9yxwut ui6tev',
  56: '19qd949 v841t3 1l5ygx 1l4nnu9 1ap9f8v 1vpr4f2 44sz6p 1h3qvcs 1hqstv5',
  59: '1f2hzqo 1oqthp1',
  60: '1kzmr90',
  61: '1gwe6jw 1u472qn',
  62: '11e9v3u utsh08',
  63: '1udhbck 1ymltcf',
  65: 'st6tps 1pbmt9s 92xxzd w4foh5 1j6266b',
  66: '1vl1r1o',
  67: 'y0z21u pw6mtm',
  68: 'bhbuig',
  69: '12zdm7c 13yzvg6',
  70: '1ykzv82 ejktoj',
  71: '18jq6i8',
  72: 'doblnw',
  74: '1y1hct9',
  75: '1xtn573 xfa04r 3zo7p8 mf5shn 1mat3wr 1ue05uf 1tk6wd6 gldndk 19sc2w1 t3inhu dg9h1s tg2bsq 12vhq16 16smlmb 953t15 1abonvs qsvcjw csbb33 esulg5 7m3rb7 n2tmv3 1qxc283 mo4yup 1674xs7 1gjv1ty 1ieqvr1 jsk0rk kplh1z xfepsh 4l10se 146bgn6 sq2pru 1m1kkj2 135vmqs sw72tb 19dc4it 1ywp6t5 cjjupm 1id0tb0 1a4lk4f 1nq3nz5 1925pbx x8c3ku 17jo6kh 1vxy4vk 13z14ot 156l1ns bz0xgy 1fixfq3 1cf979w 1tiso43 1gyqyfd mxqubd h9mwf zs0j13 1fzfs3a 1gxdpco x4a5wv syccso 144y591 1nhfxia vqqwju 1h0szbt 1dmr1ur 1v6pnyr mn7rt0 1dp1db8 351e7b 1xp8vqw 8tgale 4w2e7s 1x34eo3 x5571m rteq6',
  76: '1wfde1u 16o8vu6 1e3x81l atq9kg tt3tvd l342z2',
  77: '703ax1 14gh5oz',
  79: '1woefmw',
  80: 'kxfr7g pvto2r 1juu7do ih5lbe 1abum8x 1giypfw 1scqgxa 15iil05 1d32i96 2r1312 1etxlcy ejbesf yasqvx 1qkhytt 16dboc0 5kun9j rzkug3 tvir1f 1vyhlfd ic70ap 9iy1o9 11wlu2i 1vrl6k6 148c8hj lsk2al 6ctwot ix12ht 1rk4vaw 1en5jf5 ypfof2 1xx2w1h 1up0xuj t640v6 13gcycl mpifzx b41kuk 9xjuv2 1x8r303 1u2xuq4 11zopjo 1si0b6n 1hsjpzp f8m738 14efo76 meslv7 1lkccm 1yonh1x 70dnz1 10u05fb mmocfa 1sejtug 7v7x3m fv5oxh 1un6ssa 180czuj 11iz0gj',
  81: 'f1mjqs 7o698f jf9zg4 bgs6t4 1pxt5v7 gzfoim',
  82: '19hwakt 6dil58 ww0svr',
  83: 'rgxnsu 6yyxet 1yko4aa 1gjvbp',
  84: '2wzggx 16lf596 tw32ig 1h4hkhz',
  85: 'b2i7h4 1jlxrjo 1vsms26 eeqerj',
  86: 'gar4tw ao8l4d 13jvx0g 9raqp5 1pg80sv',
  89: '1hr9i1w 15wzlb2 1qu6vaa 1tw8jlj',
  90: 'ey36e2 1a4uesd 144miw2',
  92: '1ub172a kiztys t58mjy mnpszg 1ji35gv 1s53zg0 1ittio1',
  95: 'iqxm57 19daqne dyf0u3 chf8ga 1q390ml ctwj16 15lekqf tvql7 1awnpg9 1oiujgv',
  104: '12v9kim 1nyp448',
  108: '1wxs666 1ope9lo a0b71n',
  115: '1xrvn3n 1rxoqme',
  117: 'fu4bdd s5nzy6',
  119: '163qyvt 19vz5yp',
  128: '1xi4uch',
  129: 'vzaeah 3gsgw1',
  130: 'towp8p 1p99jxg',
  133: 'bha28g lu53f 1w93lgb nhfz9z 1itncb7',
  143: 'q25wwa',
  150: '1r23pn0 1kre40w vm3d6u 1lmlg8r 12k83p9 17ly4dx 1pgyo2i',
  152: 'lc6hnt uy96zm',
  170: 'ieg0pb 50e0k0',
  178: '18xgff8 1i5q4vo 1r0m77i 11uv7al 1714mul nnpvw0 7mspym 1jni4vu',
};

const byHash = new Map<string, number>();
for (const [ratio, hashes] of Object.entries(RATIOS)) {
  for (const hash of hashes.split(' ')) byHash.set(hash, Number(ratio) / 100);
}

function hashPath(path: string) {
  let x = 2166136261;
  for (let i = 0; i < path.length; i += 1) {
    x ^= path.charCodeAt(i);
    x = Math.imul(x, 16777619) >>> 0;
  }
  return x.toString(36);
}

/** Known shape of a stored photo; 1 (square) when it is not in the list. */
export function photoRatio(url: string): number {
  const at = url.indexOf('/products/');
  if (at < 0) return 1;
  return byHash.get(hashPath(decodeURIComponent(url.slice(at + 1)))) ?? 1;
}
