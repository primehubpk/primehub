import assert from 'node:assert/strict';
import test from 'node:test';
import { COPY_OF, dealPrices, shownFor, TAKEN_OFF, isLive, isShown, toCategories, toProduct, toCard, toSettings } from '@/lib/catalog';
import { hasColor } from '@/lib/colors';
import { deliveryFor } from '@/lib/delivery';
import { firstOption, noteFor } from '@/lib/options';
import { boxesOf, forYou, similarTo } from '@/lib/pick';
import { exactOption, readLines } from '@/lib/orders';
import { searchCards } from '@/lib/search';
import { sizeInfo } from '@/lib/sizes';
import { cleanDescription, cleanTitle, pakMobile, whatsappLink } from '@/lib/text';

const row = {
  id: 'a1', title: 'Red Glass Bangles', category: 'Glass bangles', price: 400, originalPrice: 500, imageUrl: 'https://images.primehubmall.com/products/a.webp', createdAt: '2026-01-01',
  variantMatrix: [
    { id: 'same', color: 'As shown', size: '2.8 - Large (Dhai size / Healthy hand)', price: 400, stock: 3 },
    { id: 'same', color: 'As shown', size: '2.4 - Ponay 2 / Apda 2 size', price: 400, stock: 0 },
    { id: 'same', color: 'As shown', size: '2.6 - Sawa 2 (Regular standard size)', price: 400, stock: 9 },
  ],
};
const none = new Map();
const product = toProduct(row, none);

test('hand-typed size labels become one short chip', () => {
  assert.equal(sizeInfo('2.6 regular Sawa2').short, '2.6');
  assert.equal(sizeInfo('12 number — 5–8 year baby').short, '12');
  assert.equal(sizeInfo('Mix size 8 10 12').short, 'Mix 8-10-12');
  assert.equal(sizeInfo('').short, '');
});

test('sizes keep their own rows even when the old site gave them one shared id', () => {
  assert.deepEqual(product.options.map((option) => option.short), ['2.4', '2.6', '2.8']);
  assert.deepEqual(product.sizes, ['2.6', '2.8']);
});

test('an order gets exactly the size that was asked for, never another', () => {
  const wanted = row.variantMatrix[0].size;
  assert.equal(exactOption(product, { color: 'As shown', size: wanted })?.size, wanted);
  assert.throws(() => exactOption(product, { color: 'As shown', size: '9.9' }));
  assert.throws(() => readLines([]));
  assert.equal(readLines([{ id: 'a1', qty: -4 }])[0].qty, 1);
});

test('the size is never guessed, but the saved size is chosen when it is in stock', () => {
  assert.equal(firstOption(product.options), null);
  assert.equal(firstOption(product.options, '2.6')?.short, '2.6');
  assert.equal(firstOption(product.options, '2.4'), null);
  assert.equal(noteFor(product.options, product.options[1]), 'Size 2.6');
});

test('a Mega Deal price is the price of every size', () => {
  const deals = dealPrices({ glassDealShowcase: { enabled: true, items: [{ productId: 'a1', dealPrice: 300, referencePrice: 450 }] } });
  const deal = toProduct(row, deals);
  assert.equal(deal.price, 300);
  assert.equal(deal.was, 450);
  assert.ok(deal.options.every((option) => option.price === 300));
  assert.equal(dealPrices({ glassDealShowcase: { enabled: false, items: [{ productId: 'a1', dealPrice: 300 }] } }).size, 0);
});

test('hidden and wholesale products never reach the shop', () => {
  assert.equal(isLive(row), true);
  for (const change of [{ published: false }, { active: false }, { isWholesale: true }, { category: 'Wholesale' }]) assert.equal(isLive({ ...row, ...change }), false);
});

test('two categories with the same name are one for the customer', () => {
  const list = toCategories([{ id: '1', title: 'Glass bangles', sortOrder: 1 }, { id: '2', title: 'glass bangles', sortOrder: 2 }, { id: '3', title: 'Wholesale' }], [toCard(product)]);
  assert.equal(list.length, 1);
  assert.equal(list[0].count, 1);
});

test('delivery is free from the fifth piece', () => {
  const rule = { charge: 350, freeFrom: 5 };
  assert.deepEqual([1, 4, 5, 9].map((pieces) => deliveryFor(pieces, rule).charge), [350, 350, 0, 0]);
  assert.equal(deliveryFor(3, rule).left, 2);
  assert.equal(deliveryFor(9, { charge: 350, freeFrom: 0 }).charge, 350);
});

test('delivery from the settings, with the usual numbers when nothing is saved', () => {
  assert.deepEqual(toSettings({}).delivery, { charge: 350, freeFrom: 5 });
  assert.deepEqual(toSettings({ main: { deliveryCharge: 200, freeDelivery: { enabled: false } } }).delivery, { charge: 200, freeFrom: 0 });
});

test('Pakistani mobile numbers in any style', () => {
  for (const number of ['0300 1234567', '+92 300 1234567', '00923001234567', '3001234567']) assert.equal(pakMobile(number), '03001234567');
  for (const number of ['12345', '042 1234567', '']) assert.equal(pakMobile(number), '');
  assert.equal(whatsappLink('0300-1234567'), 'https://wa.me/923001234567');
});

test('retired offers disappear from titles and descriptions', () => {
  assert.equal(cleanTitle('Wholesale Glass Bangles'), 'Glass Bangles');
  assert.equal(cleanDescription('Pyari choori. Buy 1 get 1 free today! Size 2.6.'), 'Pyari choori. Size 2.6.');
});

test('search understands Roman Urdu and one wrong letter', () => {
  const cards = [toCard(product), { ...toCard(product), id: 'b', title: 'Golden Metal Bangles', category: 'Metal bangles' }];
  assert.deepEqual(searchCards(cards, 'lal choori').map((card) => card.id), ['a1']);
  assert.deepEqual(searchCards(cards, 'laal chori').map((card) => card.id), ['a1']);
  assert.deepEqual(searchCards(cards, 'goldn').map((card) => card.id), ['b']);
  assert.equal(searchCards(cards, 'xyzxyz').length, 0);
});

test('colours come from the words of the title', () => {
  assert.equal(hasColor(toCard(product), 'lal'), true);
  assert.equal(hasColor(toCard(product), 'hara'), false);
  assert.equal(hasColor({ ...toCard(product), title: 'Coloured Kangan' }, 'lal'), false);
});

test('the three closed categories are left out of everything a customer sees', () => {
  for (const category of ['jewellery Bangles', 'Watches', 'Ladies Handbags']) assert.equal(isShown({ id: 'x', category }), false, category);
  for (const category of ['Jewellery collection', 'Metal bangles', 'Glass bangles', null]) assert.equal(isShown({ id: 'x', category }), true, String(category));
});

test('a deal box has the new price only while the saved one is still the old one', () => {
  const id = 'vsc4IbWRrDO1kz2IGygZ';
  const saved = (price: number) => ({ ...row, id, title: 'Bright Pink Blue and Green Glass Bangles Gift Box', price, originalPrice: 3000 });
  const box = toProduct(saved(1210), new Map([[id, { price: 1210, was: 3000 }]]));
  assert.deepEqual([box.price, box.was, box.title, box.box?.kind], [2000, 3000, 'Golden Silver Glass Deal Box — 10 darjan + metal bangles', 'glass']);
  assert.deepEqual(box.box?.inside.slice(0, 2), ['10 darjan kaanch ki bangles', '10 rang, har rang ki 1 darjan']);
  assert.ok(box.options.every((option) => option.price === 2000));
  const later = toProduct(saved(1210), new Map([[id, { price: 1900, was: 3000 }]]));
  assert.equal(later.price, 1900);
  const slim = toProduct({ ...row, id: '16CbiM9CdxtvhszzGYGu', title: 'Mixed Color Slim Bangles in Shop Display Box', price: 1210 }, new Map());
  assert.equal(slim.price, 2000);
  assert.match(slim.title, /12 darjan \+ 16 kashmiri$/);
});

test('the counts and prices he gave on 2 Jan show, and a later word of his in the admin wins', () => {
  const made = (id: string, more: object, deals = new Map()) => toProduct({ ...row, id, title: 'Metal Bangles', ...more }, deals);
  const nine = made('CCP6wolyukHoTOWmig3l', { price: 4950, description: 'Dhamaka 20 darjan bangles metal' });
  assert.deepEqual([nine.facts.pack, nine.box?.kind, nine.box?.inside[0], nine.price], ['24 darjan + metal bangles', 'metal', '24 darjan metal bangles', 4950]);
  assert.match(nine.description, /24 darjan/);
  const half = made('oFaJN9wq2OHJcK1hUajY', { price: 1640 });
  assert.deepEqual([half.price, half.was, half.deal, half.box?.half], [1500, 0, false, true]);
  assert.match(half.title, /Aadha packet, 6 set, 6 darjan$/);
  const typed = made('oFaJN9wq2OHJcK1hUajY', { price: 1640, priceChecked: true, pack: '12 set' });
  assert.deepEqual([typed.price, typed.facts.pack, typed.box?.inside, typed.box?.half], [1640, '12 set', ['12 set'], undefined]);
  const jelly = 'olyH0uP7w0c1OHqUCZvf', deal = new Map([[jelly, { price: 1210, was: 1999 }]]);
  assert.deepEqual([made(jelly, { price: 1210 }, deal).price, made(jelly, { price: 1210 }, deal).was], [2000, 3000]);
  assert.equal(made(jelly, { pack: '18 darjan' }, deal).box?.inside[0], '18 darjan jelly glass bangles');
});

test('glass and metal boxes never stand in one row, and a copy leads to a product that is no copy', () => {
  const card = (id: string, kind: 'glass' | 'metal') => ({ ...toCard(product), id, box: { kind, name: id, inside: [] } });
  const all = [card('a', 'metal'), card('b', 'glass'), card('c', 'metal')];
  assert.deepEqual(similarTo(all, all[0], 9).map((item) => item.box?.kind).filter((kind) => kind === 'glass'), []);
  assert.deepEqual(boxesOf(all, 'metal').map((item) => item.id), ['a', 'c']);
  assert.deepEqual(boxesOf(all, 'glass').map((item) => item.id), ['b']);
  assert.ok([...Object.values(COPY_OF), ...Object.values(TAKEN_OFF)].every((id) => !shownFor(id)));
});

test('For You follows the searches first', () => {
  const card = (id: string, title: string) => ({ ...toCard(product), id, title });
  const all = [card('1', 'Red Glass Bangles'), card('2', 'Green Glass Bangles'), card('3', 'Pearl Necklace')];
  assert.equal(forYou(all, { seen: [], searched: ['haar'] }, 3)[0].id, '3');
});
