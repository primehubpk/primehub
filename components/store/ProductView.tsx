'use client';

import { MessageCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { pieces, useCart } from '@/lib/cart';
import { whatsappLink } from '@/lib/text';
import { track } from '@/lib/track';
import type { Card, Option, Product } from '@/lib/types';
import { addToCart } from '@/lib/ui';
import { useMine } from '@/lib/mine';
import BangleMeter from './BangleMeter';
import Heart from './Heart';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import { useChosen } from './useChosen';
import Price from './Price';
import { useStoreInfo } from './StoreContext';

export default function ProductView({ product, card }: { product: Product; card: Card }) {
  const { delivery, whatsapp } = useStoreInfo();
  const inCart = pieces(useCart((state) => state.lines));
  const [option, setOption] = useChosen(product.options);
  const [missing, setMissing] = useState(false);
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState(0);
  const strip = useRef<HTMLUListElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const gone = product.stock < 1;
  const mustPick = product.options.length > 1;
  const most = Math.min(20, option?.stock ?? product.stock);

  useEffect(() => {
    track('ViewContent', [{ id: product.id, title: product.title, category: product.category, price: product.price }]);
    useMine.getState().see(product.id);
  }, [product]);

  const show = (index: number) => {
    const list = strip.current;
    if (list) list.scrollTo({ left: list.clientWidth * index, behavior: 'smooth' });
  };

  const choose = (next: Option) => {
    setOption(next);
    setMissing(false);
    setQty((count) => Math.min(count, Math.max(1, next.stock)));
    const index = product.photos.findIndex((item) => item.url === next.photo);
    if (index >= 0 && index !== photo) show(index);
  };

  const add = () => {
    if (mustPick && !option) {
      setMissing(true);
      picker.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    addToCart(card, option, qty);
    setQty(1);
  };

  // The frame follows the first photo; taller or wider ones sit inside it whole.
  const frame = Math.max(0.62, Math.min(1.5, product.photos[0]?.ratio ?? 1));

  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-6 pt-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-12 md:pt-4">
      <div className="md:sticky md:top-[96px] md:self-start">
        <ul
          ref={strip}
          aria-label="Photos"
          className="no-bar -mx-4 flex snap-x snap-mandatory overflow-x-auto md:mx-0 md:rounded-2xl"
          onScroll={(event) => setPhoto(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
        >
          {product.photos.map((item, index) => (
            <li key={item.url} className="fit max-h-[76dvh] w-full shrink-0 snap-center md:max-h-[82vh]" style={{ aspectRatio: frame }}>
              <Photo src={item.url} alt={index ? `${product.title}, photo ${index + 1}` : product.title} ratio={item.ratio} eager={index === 0} className="!bg-transparent" />
            </li>
          ))}
        </ul>
        {product.photos.length > 1 && (
          <ul className="no-bar mt-3 flex gap-2 overflow-x-auto" aria-label="Photo chunein">
            {product.photos.map((item, index) => (
              <li key={item.url} className="shrink-0">
                <button type="button" onClick={() => show(index)} aria-label={`Photo ${index + 1}`} aria-current={index === photo} className={`block w-16 overflow-hidden rounded-lg border-2 bg-white ${index === photo ? 'border-rani' : 'border-transparent'}`}>
                  <Photo src={item.url} alt="" ratio={1} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <div className="flex items-start gap-2">
          <h1 className="min-w-0 flex-1 font-display text-[1.5rem] leading-tight md:text-[2.1rem]">{product.title}</h1>
          <Heart id={product.id} title={product.title} className="border border-ink/20 bg-white" />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Price price={option?.price ?? product.price} was={product.was} size="lg" />
          {product.deal && <span className="rounded-full bg-rani px-3 py-1 text-xs font-bold text-white">Mega Deal</span>}
        </div>

        {gone ? (
          <p className="mt-5 rounded-xl bg-rani-wash p-4 font-semibold">Ye khatam ho gayi hai. WhatsApp par pooch lein, kab aayegi.</p>
        ) : (
          <>
            {product.options.some((item) => item.short) && (
              <div ref={picker} className="mt-6">
                <h2 className="mb-2 font-bold">{mustPick ? 'Size chunein' : 'Size'}</h2>
                <OptionPicker options={product.options} value={option} missing={missing} onChange={choose} />
              </div>
            )}
            <div className="mt-4 flex items-center gap-4">
              <span className="font-bold" id="qty">Kitni?</span>
              <div role="group" aria-labelledby="qty" className="flex items-center rounded-full border border-ink/25 bg-white">
                <button type="button" aria-label="Kam karein" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="grid size-11 place-items-center disabled:opacity-30"><Minus size={18} aria-hidden="true" /></button>
                <output className="w-8 text-center text-lg font-bold tabular-nums">{qty}</output>
                <button type="button" aria-label="Zyada karein" disabled={qty >= most} onClick={() => setQty(qty + 1)} className="grid size-11 place-items-center disabled:opacity-30"><Plus size={18} aria-hidden="true" /></button>
              </div>
            </div>
          </>
        )}

        <div className="mt-6 rounded-2xl border border-line bg-white p-4"><BangleMeter pieces={inCart} rule={delivery} /></div>

        <dl className="mt-6 divide-y divide-line border-y border-line text-[.95rem]">
          <Fact name="Adaigi">Cash on delivery. Paise cheez haath mein aane par.</Fact>
          <Fact name="Pohanch">3 se 5 din, poore Pakistan mein.</Fact>
          <Fact name="Toot jaye to">Parcel kholte waqt video banayein aur 24 ghante mein WhatsApp karein. Badal kar denge ya paise wapas.</Fact>
          {product.description && <Fact name="Tafseel">{product.description}</Fact>}
        </dl>
        <a href={whatsappLink(whatsapp, `Assalam o Alaikum, mujhe is ke baare mein poochna hai: ${product.title}`)} target="_blank" rel="noopener noreferrer" className="btn-line mt-5 w-full"><MessageCircle size={20} aria-hidden="true" /> WhatsApp par poochein</a>
      </div>

      {!gone && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 pb-[calc(var(--safe-b)+.7rem)] pt-2.5 md:static md:z-auto md:col-start-2 md:-mt-2 md:border-0 md:bg-transparent md:p-0">
          <button type="button" onClick={add} className="btn-rani w-full !min-h-[52px] text-[1.05rem]">
            <ShoppingBag size={21} aria-hidden="true" /> Add to Cart
            <span className="font-semibold tabular-nums">Rs {((option?.price ?? product.price) * qty).toLocaleString('en-PK')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[92px_1fr] gap-3 py-3">
      <dt className="font-bold">{name}</dt>
      <dd className="whitespace-pre-line text-ink/85">{children}</dd>
    </div>
  );
}
