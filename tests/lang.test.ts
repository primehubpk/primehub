import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { translator } from '@/lib/lang/index';
import { EN } from '@/lib/lang/en';
import { UR } from '@/lib/lang/ur';
import { cleanTitle } from '@/lib/text';

/** Every line that the store puts through t('...'), with the file it is in. */
function lines() {
  const found = new Map<string, string>();
  const walk = (folder: string): string[] => fs.readdirSync(folder, { withFileTypes: true })
    .flatMap((entry) => entry.isDirectory() ? walk(path.join(folder, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(folder, entry.name)] : []);
  for (const file of ['components/store', 'components/rod', 'app/[lang]'].flatMap(walk)) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const literal = (node?: ts.Node): void => {
      if (!node) return;
      if (ts.isStringLiteral(node)) found.set(node.text, file);
      else if (ts.isConditionalExpression(node)) { literal(node.whenTrue); literal(node.whenFalse); }
      else if (ts.isBinaryExpression(node)) { literal(node.left); literal(node.right); }
    };
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && node.expression.getText() === 't') literal(node.arguments[0]);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

test('every line of the store is there in English and in Urdu', () => {
  const all = lines();
  assert.ok(all.size > 200, `only ${all.size} lines found`);
  const ur = translator('ur', UR);
  const missing: string[] = [];
  for (const [line, file] of all) {
    if (!/[a-z]{2}/i.test(line)) continue;
    if (EN.words[line] === undefined) missing.push(`English, ${file}: ${line}`);
    if (UR.words[line] === undefined && /[a-z]{3}/i.test(ur(line).replace(/\{\d\}/g, ''))) missing.push(`Urdu, ${file}: ${line}`);
  }
  assert.deepEqual(missing, []);
});

test('a line keeps its numbers in every language', () => {
  for (const book of [EN, UR]) for (const [line, said] of Object.entries(book.words)) {
    for (const hole of line.match(/\{\d\}/g) ?? []) assert.ok(said.split('|').every((form) => form.includes(hole) || form.includes('1')), `${line} -> ${said}`);
  }
});

test('names, counts and box contents are said in each language, prices and sizes unchanged', () => {
  const ro = translator('ro', { words: {}, names: {} }), en = translator('en', EN), ur = translator('ur', UR);
  assert.equal(ro('10 darjan kaanch ki bangles'), '10 darjan kaanch ki bangles');
  assert.equal(en('10 darjan kaanch ki bangles'), '10 dozen glass bangles');
  assert.equal(ur('10 darjan kaanch ki bangles'), '10 درجن کانچ کی چوڑیاں');
  assert.equal(ur.title('Golden Ball-Bead Metal Bangles — 2 darjan'), 'گولڈن گول موتیوں والی میٹل چوڑیاں — 2 درجن');
  assert.equal(ur.title('Red Bangles 2.6'), 'لال چوڑیاں 2.6');
});

test('an Urdu name reads like Urdu: no word twice, the right form, kids first', () => {
  const ur = translator('ur', UR);
  const said: Record<string, string> = {
    'Colorful Stone-Studded Metal Bangles': 'رنگین نگوں والی میٹل چوڑیاں',
    'Blush Pink Stainless Steel Bangles Bundle — 2 darjan': 'ہلکی گلابی سٹین لیس سٹیل چوڑیوں کا بنڈل — 2 درجن',
    'Black Clover Necklace and Matching Stud Earrings': 'کالا کلوور ہار اور میچنگ ٹاپس',
    'Gold-Tone Fine Glitter Bangles for Kids': 'بچیوں کی گولڈن باریک گلٹر چوڑیاں',
    'Fancy Metal Bangles Set with Pearl Kangan': 'فینسی میٹل چوڑیوں کا سیٹ، ساتھ موتیوں والے کنگن',
    'Silver Rhinestone Metal Bangles in Red Gift Box': 'سلور نگینوں والی میٹل چوڑیاں، لال گفٹ باکس میں',
    'Glitter Wavy Glass Bangles in Gold Blue Red and Green': 'گلٹر لہریا کانچ چوڑیاں، گولڈن نیلے لال اور ہرے رنگوں میں',
    'Four Color Options for Velvet Pearl Border Metal Kadas': 'ویلوٹ موتی بارڈر والے میٹل کڑے، 4 رنگ',
  };
  for (const [name, urdu] of Object.entries(said)) assert.equal(ur.title(name), urdu);
  assert.equal(cleanTitle('Gold-Tone Wavy Metal Kangan Bangles'), 'Gold-Tone Wavy Metal Kangan');
  assert.equal(cleanTitle('Rainbow Multicolor Metal Metal Bangles'), 'Rainbow Metal Bangles');
});
