'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, MessageCircle, Minus, Plus, ShoppingBag, ZoomIn } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { pieces, useCart } from '@/lib/cart';
import { noteFor } from '@/lib/options';
import { SITE_URL } from '@/lib/site';
import { rupees, whatsappLink } from '@/lib/text';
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
import { productPath } from './ProductCard';
import { useStoreInfo } from './StoreContext';
import Viewer from './Viewer';

type Props = {
  product: Product;
  card: Card;
  /** Other designs of the same kind, for the row under the photo. */
  like: Card[];
  /** The products before and after this one in its kind: the arrows go on to them. */
  before: string;
  after: string;
};

export default function ProductView({ product, card, like, before, after }: Props) {
  const { delivery, whatsapp } = useStoreInfo();
  const router = useRouter();
  const inCart = pieces(useCart((state) => state.lines));
  const [option, setOption] = useChosen(product.options);
  const [missing, setMissing] = useState(false);
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState(0);
  const [viewing, setViewing] = useState(false);
  const strip = useRef<HTMLUListElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const { photos } = product;
  const gone = product.stock < 1;
  const mustPick = product.options.length > 1;
  const most = Math.min(20, option?.stock ?? product.stock);

  useEffect(() => {
    track('ViewContent', [{ id: product.id, price: product.price }]);
    useMine.getState().see(product.id);
  }, [product]);

  const show = (index: number) => {
    const list = strip.current;
    if (list) list.scrollTo({ left: list.clientWidth * index, behavior: 'smooth' });
  };

  /** Through this product's own photos first, then on to the next design. */
  const step = (by: number) => {
    if (photo + by >= 0 && photo + by < photos.length) { show(photo + by); return; }
    const next = by > 0 ? after : before;
    if (next) router.push(productPath(next));
  };

  // A swipe past the last photo does the same as the arrow.
  const swipe = useRef({ x: 0, y: 0, at: 0 });
  const onTouchEnd = (event: React.TouchEvent) => {
    const dx = event.changedTouches[0].clientX - swipe.current.x, dy = event.changedTouches[0].clientY - swipe.current.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const by = dx < 0 ? 1 : -1;
    if (swipe.current.at + by < 0 || swipe.current.at + by >= photos.length) step(by);
  };

  const choose = (next: Option) => {
    setOption(next);
    setMissing(false);
    setQty((count) => Math.min(count, Math.max(1, next.stock)));
    const index = photos.findIndex((item) => item.url === next.photo);
    if (index >= 0 && index !== photo) show(index);
  };

  const ready = () => {
    if (!mustPick || option) return true;
    setMissing(true);
    picker.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  };
  const add = () => { if (ready()) { addToCart(card, option, qty); setQty(1); } };

  const price = option?.price ?? product.price;
  const note = noteFor(product.options, option);
  const message = ['Assalam o Alaikum, ye order karna hai:', `${qty} x ${product.title}${note ? ` (${note})` : ''}`, rupees(price * qty), SITE_URL + productPath(product.id)].join('\n');

  // The frame follows the first photo; taller or wider ones sit inside it whole.
  const frame = Math.max(0.62, Math.min(1.5, photos[0]?.ratio ?? 1));
  const arrow = 'absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[0_4px_16px_-4px_rgba(40,20,15,.4)] hover:bg-white md:size-12';

  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-5 pt-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-12 md:pt-6">
      <div className="md:sticky md:top-[96px] md:self-start">
        <div className="relative -mx-4 overflow-hidden bg-blush md:mx-0 md:rounded-[28px]">
          <ul
            ref={strip}
            aria-label="Photos"
            className="no-bar flex snap-x snap-mandatory overflow-x-auto"
            onScroll={(event) => setPhoto(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
            onTouchStart={(event) => { swipe.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, at: photo }; }}
            onTouchEnd={onTouchEnd}
          >
            {photos.map((item, index) => (
              <li key={item.url} className="fit max-h-[72dvh] w-full shrink-0 snap-center md:max-h-[80vh]" style={{ aspectRatio: frame }} onClick={() => setViewing(true)}>
                <Photo src={item.url} alt={index ? `${product.title}, photo ${index + 1}` : product.title} ratio={item.ratio} eager={index === 0} className="!bg-transparent" />
              </li>
            ))}
          </ul>
          {(photo > 0 || before) && <button type="button" onClick={() => step(-1)} aria-label={photo > 0 ? 'Pichli photo' : 'Pichla design'} className={`${arrow} left-2.5`}><ChevronLeft size={24} aria-hidden="true" /></button>}
          {(photo < photos.length - 1 || after) && <button type="button" onClick={() => step(1)} aria-label={photo < photos.length - 1 ? 'Agli photo' : 'Agla design'} className={`${arrow} right-2.5`}><ChevronRight size={24} aria-hidden="true" /></button>}
          <button type="button" onClick={() => setViewing(true)} className="absolute bottom-3 left-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/90 px-3.5 text-sm font-semibold"><ZoomIn size={17} aria-hidden="true" />Zoom</button>
          {photos.length > 1 && <p className="absolute bottom-3 right-3 rounded-full bg-ink/75 px-3 py-1 text-xs font-semibold tabular-nums text-white">{photo + 1} / {photos.length}</p>}
        </div>

        <ul className="no-bar -mx-4 mt-3 flex items-start gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" aria-label="Is ki photos aur isi tarah ke design">
          {photos.length > 1 && photos.map((item, index) => (
            <li key={item.url} className="shrink-0">
              <button type="button" onClick={() => show(index)} aria-label={`Photo ${index + 1}`} aria-current={index === photo} className={`block w-[68px] overflow-hidden rounded-xl border-2 bg-white ${index === photo ? 'border-mor' : 'border-transparent'}`}>
                <Photo src={item.url} alt="" ratio={1} />
              </button>
            </li>
          ))}
          {photos.length > 1 && like.length > 0 && <li aria-hidden="true" className="mx-1 h-[68px] w-px shrink-0 bg-line" />}
          {like.map((item) => (
            <li key={item.id} className="shrink-0">
              <Link href={productPath(item.id)} prefetch={false} aria-label={item.title} className="block w-[68px] overflow-hidden rounded-xl border-2 border-transparent bg-white hover:border-ink/30"><Photo src={item.photo} alt="" ratio={1} /></Link>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <div className="flex items-start gap-2">
          <h1 className="min-w-0 flex-1 font-display text-[1.85rem] leading-[1.08] md:text-[2.75rem]">{product.title}</h1>
          <Heart id={product.id} title={product.title} className="border border-ink/15 bg-white" />
        </div>
        <div className="mt-2.5"><Price price={price} was={product.was} size="lg" /></div>

        {gone ? (
          <p className="mt-5 rounded-2xl bg-gulabi-wash p-4 font-semibold">Ye khatam ho gayi hai. WhatsApp par pooch lein, kab aayegi.</p>
        ) : (
          <>
            {product.options.some((item) => item.short) && (
              <div ref={picker} className="mt-5">
                <h2 className="mb-2 font-bold">{mustPick ? 'Size chunein' : 'Size'}</h2>
                <OptionPicker options={product.options} value={option} missing={missing} onChange={choose} />
              </div>
            )}
            <div className="mt-4 flex items-center gap-4">
              <span className="font-bold" id="qty">Kitni?</span>
              <div role="group" aria-labelledby="qty" className="flex items-center rounded-full border border-ink/20 bg-white">
                <button type="button" aria-label="Kam karein" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="grid size-11 place-items-center disabled:opacity-30"><Minus size={18} aria-hidden="true" /></button>
                <output className="w-8 text-center text-lg font-bold tabular-nums">{qty}</output>
                <button type="button" aria-label="Zyada karein" disabled={qty >= most} onClick={() => setQty(qty + 1)} className="grid size-11 place-items-center disabled:opacity-30"><Plus size={18} aria-hidden="true" /></button>
              </div>
            </div>
          </>
        )}

        <div className="mt-5 rounded-2xl bg-blush p-4"><BangleMeter pieces={inCart} rule={delivery} /></div>

        <dl className="mt-5 divide-y divide-line border-y border-line text-[.95rem]">
          <Fact name="Adaigi">Cash on delivery. Paise cheez haath mein aane par.</Fact>
          <Fact name="Pohanch">3 se 5 din, poore Pakistan mein. Bahar ke mulk ke liye WhatsApp karein.</Fact>
          <Fact name="Toot jaye to">Parcel kholte waqt video banayein aur 24 ghante mein WhatsApp karein. Badal kar denge ya paise wapas.</Fact>
          {product.description && <Fact name="Tafseel">{product.description}</Fact>}
        </dl>
        {gone && <a href={whatsappLink(whatsapp, `Assalam o Alaikum, ye kab aayegi? ${product.title}`)} target="_blank" rel="noopener noreferrer" className="btn-line mt-5 w-full"><MessageCircle size={20} aria-hidden="true" /> WhatsApp par poochein</a>}
      </div>

      {viewing && <Viewer title={product.title} photos={photos} start={photo} onClose={() => setViewing(false)} />}

      {!gone && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-page px-4 pb-[calc(var(--safe-b)+.7rem)] pt-2.5 md:static md:z-auto md:col-start-2 md:-mt-2 md:border-0 md:bg-transparent md:p-0">
          <a href={whatsappLink(whatsapp, message)} onClick={(event) => { if (!ready()) event.preventDefault(); }} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp order karein" className="btn-line !min-h-[52px] shrink-0 !px-4"><MessageCircle size={22} aria-hidden="true" className="text-mor" /><span className="hidden sm:inline">WhatsApp order</span></a>
          <button type="button" onClick={add} className="btn-main !min-h-[52px] min-w-0 flex-1 !px-4 text-[1.05rem]">
            <ShoppingBag size={21} aria-hidden="true" /> Add to Cart
            <span className="font-semibold tabular-nums">{rupees(price * qty)}</span>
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
