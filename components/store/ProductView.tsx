'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { pieces, useCart } from '@/lib/cart';
import { plainName } from '@/lib/details';
import { askFor, noteFor, titleFor } from '@/lib/options';
import { sizeSpan } from '@/lib/sizes';
import { SITE_URL } from '@/lib/site';
import { rupees, whatsappLink } from '@/lib/text';
import { track } from '@/lib/track';
import type { Card, Option, Product } from '@/lib/types';
import { useKept } from '@/lib/back';
import { addToCart } from '@/lib/ui';
import { useMine } from '@/lib/mine';
import BoxChoices from './BoxChoices';
import BoxInside from './BoxInside';
import BangleMeter from './BangleMeter';
import DetailRows from './DetailRows';
import Gallery, { Thumbs, thumb } from './Gallery';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import { useChosen } from './useChosen';
import Price from './Price';
import { productPath } from './ProductCard';
import { SizeLink } from './SizeGuide';
import Stepper from './Stepper';
import { useStoreInfo } from './StoreContext';
import { useT } from './Lang';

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
  const t = useT();
  const { delivery, whatsapp } = useStoreInfo();
  const router = useRouter();
  const inCart = pieces(useCart((state) => state.lines));
  const [option, setOption] = useChosen(product.options);
  const [missing, setMissing] = useState(false);
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useKept('photo', 0);
  const picker = useRef<HTMLDivElement>(null);
  const { photos } = product;
  const gone = product.stock < 1;
  const mustPick = product.options.length > 1;
  const most = Math.min(20, option?.stock ?? product.stock);

  useEffect(() => {
    track('ViewContent', [{ id: product.id, price: product.price }]);
    useMine.getState().see(product.id);
  }, [product]);

  /** Past this product's own photos: on to the next or the previous design. */
  const past = (by: 1 | -1) => { const next = by > 0 ? after : before; if (next) router.push(productPath(next)); };

  const choose = (next: Option) => {
    setOption(next);
    setMissing(false);
    setQty((count) => Math.min(count, Math.max(1, next.stock)));
    const index = photos.findIndex((item) => item.url === next.photo);
    if (index >= 0) setPhoto(index);
  };

  const ready = () => {
    if (!mustPick || option) return true;
    setMissing(true);
    picker.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  };
  const add = () => { if (ready()) { addToCart(card, option, qty); setQty(1); } };

  const price = option?.price ?? product.price;
  const { pack, count } = product.facts;
  const spec = [pack && (count ? `${t(pack)} (${t(count)})` : t(pack)), t(sizeSpan(product.sizes))].filter(Boolean).join(' · ');
  const note = noteFor(product.options, option);
  const message = [t('Assalam o Alaikum, ye order karna hai:'), `${qty} x ${product.title}${note ? ` (${note})` : ''}`, rupees(price * qty), SITE_URL + productPath(product.id)].join('\n');

  // The frame follows the first photo; taller or wider ones stand inside it whole.
  const frame = Math.max(0.9, Math.min(1.5, photos[0]?.ratio ?? 1));

  // On a phone the name and price come right under the photo, before the small pictures.
  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-3 pt-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-12 md:pt-6">
      <div className="contents md:sticky md:top-[96px] md:block md:self-start">
        <Gallery id={product.id} title={product.title} photos={photos} at={photo} onAt={setPhoto} onPast={before || after ? past : undefined} frame={frame} className="-mx-4 md:mx-0 md:rounded-[28px]" />
        <div className="order-2 min-w-0 md:mt-3">
          <Thumbs photos={photos} at={photo} onAt={setPhoto}>
            {!card.box && like.map((item) => <li key={item.id} className="shrink-0"><Link href={productPath(item.id)} prefetch={false} aria-label={t.title(item.title)} className={`${thumb} border-transparent hover:border-ink/30`}><Photo src={item.photo} alt="" ratio={1} /></Link></li>)}
          </Thumbs>
        </div>
      </div>

      <div className="contents md:block">
        <div className="order-1">
        <h1 className="font-display text-[1.75rem] leading-[1.1] md:text-[2.75rem]">{t.title(plainName(product.title))}</h1>
        {spec && <p className="mt-1.5 font-semibold text-muted">{spec}</p>}
        <div className="mt-2.5"><Price price={price} was={product.was} size="lg" unit={product.box ? 'box' : undefined} /></div>
        </div>
        <div className="order-3 min-w-0">

        {gone ? (
          <p className="mt-5 rounded-2xl bg-gulabi-wash p-4 font-semibold">{t('Ye khatam ho gayi hai. WhatsApp par pooch lein, kab aayegi.')}</p>
        ) : (
          <>
            {(product.options.length > 1 || product.options[0]?.short) && (
              <div ref={picker} className="mt-1 md:mt-5">
                <div className="mb-1 flex min-h-[40px] items-center justify-between gap-3 md:max-w-md"><h2 className="font-bold">{t(titleFor(product.options))}</h2><SizeLink sizes={product.sizes} className="min-h-[40px] text-[.92rem]" /></div>
                <OptionPicker options={product.options} value={option} missing={missing} onChange={choose} />
              </div>
            )}
            <div className="mt-4"><Stepper qty={qty} most={most} onChange={setQty} /></div>
          </>
        )}

        {card.box && <BoxInside lines={card.box.inside} className="mt-4" />}
        <div className="-mx-4"><BoxChoices card={card} onPick={(next) => router.push(productPath(next.id))} /></div>
        <div className="mt-5 rounded-2xl bg-blush p-4"><BangleMeter pieces={inCart} rule={delivery} /></div>

        <h2 className="mb-2.5 mt-6 font-display text-[1.7rem] leading-none">{t('Poori details')}</h2>
        <DetailRows card={card} />
        <dl className="divide-y divide-line border-b border-line text-[.95rem]">
          <Fact name={t('Bahar')}>{t('Doosre mulk bhi bhejte hain. Kharcha WhatsApp par batayenge.')}</Fact>
          <Fact name={t('Toot jaye to')}>{t('Parcel kholte waqt video banayein aur 24 ghante mein WhatsApp karein. Badal kar denge ya paise wapas.')}</Fact>
        </dl>
        {product.description && (
          <details className="mt-3">
            <summary className="cursor-pointer py-2 font-bold text-mor">{t('Aur tafseel (English)')}</summary>
            <p className="whitespace-pre-line pb-2 text-[.92rem] text-ink/80">{product.description}</p>
          </details>
        )}
        {gone && <a href={whatsappLink(whatsapp, `${t('Assalam o Alaikum, ye kab aayegi?')} ${product.title}`)} target="_blank" rel="noopener noreferrer" className="btn-line mt-5 w-full"><MessageCircle size={20} aria-hidden="true" /> {t('WhatsApp par poochein')}</a>}
        </div>
      </div>

      {!gone && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-page px-4 pb-[calc(var(--safe-b)+.7rem)] pt-2.5 md:static md:z-auto md:col-start-2 md:-mt-2 md:border-0 md:bg-transparent md:p-0">
          <a href={whatsappLink(whatsapp, message)} onClick={(event) => { if (!ready()) event.preventDefault(); }} target="_blank" rel="noopener noreferrer" aria-label={t('WhatsApp order karein')} className="btn-line !min-h-[52px] shrink-0 !px-4"><MessageCircle size={22} aria-hidden="true" className="text-mor" /><span className="hidden sm:inline">{t('WhatsApp order')}</span></a>
          <button type="button" onClick={add} className="btn-main !min-h-[52px] min-w-0 flex-1 !px-4 text-[1.05rem]">
            {!option && askFor(product.options) ? t(askFor(product.options)) : <><ShoppingBag size={21} aria-hidden="true" /> {t('Add to Cart')}</>}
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
