/**
 * A product's English name, said the way an Urdu speaker says it.
 * Word for word is not enough: "Kids" goes to the front, "with" and "in" open a part of their own, and
 * black is kali for choorian, kala for a haar, kale for kangan. Such a word stands in the list as
 * "kali|kala|kale".
 */
type Names = Record<string, string>;
/** 0: choorian. 1: one haar. 2: kangan, jhumke. */
type Form = 0 | 1 | 2;

const FORMS: Array<[Form, RegExp]> = [
  [0, /^(bangles?|rings?|bands?|chains?|pins?|trays?|collection|selection|storage|petal|tikka|jewell?ery|bells?|rows?|cards?|payal|dividers|deal)$/],
  [2, /^(kangan|kadas|karay|earrings?|sets|rolls|bundles|stacks|stones?|rhinestones?|gemstones?|pearls?|beads?|charms?|drops?|clusters?|tassels?|bracelets|cones|kalire|tops|edges|speckles|boxes|flowers)$/],
  [1, /^(necklace|haar|locket|pendant|bracelet|sets?|box|pack|roll|bundle|stack|kara|chura|gajra|borders?|bag|rack|tube|framework|trim|setting|taj|pair|design)$/],
];
const formOf = (word = '') => FORMS.find(([, test]) => test.test(word))?.[0];
/** "stone metal bangles" are bangles that have stones: nagon wali. */
const HAS = /^(stone|rhinestone|gemstone|pearl|bead|border|trim|rim|pattern|line|cluster|clusters|charm|fringe|dot|link|tassel)$/;
const MADE = /^(metal|stainless|glass|bangles?|kangan|kadas|slim|wide|broad|fine|bracelets?|necklace|waterproof|round|designer|glitter|bridal|decorative|pendant|earrings?|collar)$/;
const COLOR = /^(red|green|blue|pink|gold|golden|silver|black|white|purple|teal|turquoise|orange|yellow|maroon|bronze|copper|soft|and|mix|bright|pastel|rainbow|multicolor)$/;
/** Words that speak of the thing itself, not of the next word: "wide square stone kangan" are wide kangan. */
const OF_ALL = /^(wide|broad|long|new|cute|open|adjustable|festive)$/;
const KEEP = ['کا', 'کے', 'کی'];
/** Before wali, wala, wale. */
const MANY: Names = { 'نگ': 'نگوں', 'موتی': 'موتیوں', 'نگینہ': 'نگینوں', 'گچھا': 'گچھوں', 'گچھے': 'گچھوں', 'کنارا': 'کنارے', 'پھندنا': 'پھندنوں' };
const pick = (said: string, form: Form) => said.split('|')[said.includes('|') ? form : 0];

export function urduName(english: string, names: Names): string {
  let text = ` ${english.toLowerCase().replace(/&/g, 'and').replace(/multi-?colou?r(ed)?|colorful/g, 'multicolor').replace(/[-\s]+/g, ' ').trim()} `;
  // What the customer would not say
  text = text.replace(/ (gold|silver|copper|jewel) tone /g, ' $1 ').replace(/ rainbow multicolor | multicolor rainbow /, ' rainbow ').replace(/ rainbow (?=colou?r block )/, ' ').replace(/ colou?r (?=bands )/, ' multicolor ').replace(/ ring accessories /, ' rings ').replace(/ (?:bundle selection) /, ' bundle ').replace(/ (?:display|shop|individual|higher) /, ' ').replace(/ (kara|ring|bead|bell|pearl|gajra) accents /, (_, word) => ({ kara: ' karay ', gajra: ' gajra ' } as Names)[word] ?? ` ${word}s `);
  // "Nine color options for metal bangles": the bangles first
  let after = '';
  text = text.replace(/^ (\w+ colou?r)s?(?: options)? for (.+)$/, (_, count, rest) => { after = `، ${phrase(count)}`; return ` ${rest}`; });
  // "Glitter bangles for kids", "gold stone kids metal bangles": whose they are comes first
  const whose = / (?:for )?(kids|girls|boys) /.exec(text)?.[1];
  if (whose) text = ` ${whose}${text.replace(/ (?:for )?(?:kids|girls|boys) /, ' ')}`;
  const [head, ...parts] = text.trim().split(/ (?=(?:with|in) )/);
  const said = [phrase(head)];
  for (const part of parts) {
    const [, join, rest] = /^(with|in) (.*)$/.exec(part)!;
    const words = rest.split(' ');
    const plain = words.filter((word) => !/^(accents|highlights|colou?rs?|shades|rows)$/.test(word));
    const colors = plain.every((word) => COLOR.test(word));
    if (colors && !/ rows$/.test(rest)) said.push(join === 'in' ? `${phrase(plain.filter((word) => word !== 'mix').join(' '), 2)} رنگوں میں` : `ساتھ ${phrase(plain.join(' '), 1)} رنگ`);
    else said.push(join === 'in' ? `${phrase(rest, 2).replace(/لائنیں$/, 'لائنوں').replace(/رنگ$/, 'رنگوں')} میں` : `ساتھ ${phrase(rest)}`);
  }
  return (said.join('، ') + after).replace(/\s+/g, ' ').trim();

  function phrase(part: string, fixed?: Form): string {
    const words = part.split(' ').filter(Boolean);
    const bangle = words.findIndex((word) => /^bangles?$/.test(word));
    const more = bangle >= 0 && /^[a-z]/.test(words[bangle + 1] ?? '');
    const last = words[words.length - 1];
    const out: string[] = [];
    for (let at = 0; at < words.length; at += 1) {
      const word = words[at];
      const pair = names[`${word} ${words[at + 1]}`] !== undefined;
      const end = pair ? at + 1 : at;
      let form = fixed;
      if (form === undefined && /^(kids|girls|boys)$/.test(word)) form = bangle >= 0 ? 0 : formOf(last);
      if (form === undefined && OF_ALL.test(words[end])) form = bangle >= at ? 0 : formOf(last);
      for (let next = pair && HAS.test(words[end]) ? end : end + 1; form === undefined && next < words.length; next += 1) form = formOf(words[next]);
      form ??= formOf(last) ?? 0;
      if (at === bangle && more) {
        // "metal bangles set": metal chooriyon ka set
        const of = formOf(last) ?? 1;
        out.push('چوڑیوں', KEEP[of === 0 ? 2 : of === 1 ? 0 : 1]);
        continue;
      }
      out.push(pick(names[pair ? `${word} ${words[end]}` : word] ?? word, form));
      if (HAS.test(words[end]) && MADE.test(words[end + 1] ?? '') && !(pair && / وال[یاے]/.test(out[out.length - 1]))) {
        const owner = words.slice(end + 1).map(formOf).find((value) => value !== undefined) ?? 0;
        out[out.length - 1] = out[out.length - 1].replace(/\S+$/, (said) => MANY[said] ?? said);
        out.push(['والی', 'والا', 'والے'][fixed ?? owner]);
      }
      at = end;
    }
    return out.join(' ');
  }
}
