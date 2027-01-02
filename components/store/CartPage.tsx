'use client';

import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import Urdu from '@/components/Urdu';
import { lineKey, pieces, subtotal, useCart, useCartReady, type SavedLine } from '@/lib/cart';
import { CITIES } from '@/lib/cities';
import { countryOf, useCountry } from '@/lib/country';
import { deliveryFor } from '@/lib/delivery';
import { pakMobile, rupees, things, whatsappLink } from '@/lib/text';
import { track } from '@/lib/track';
import Abroad from './Abroad';
import AddOns from './AddOns';
import BangleMeter from './BangleMeter';
import Photo from './Photo';
import Endless from './Endless';
import { productPath } from './ProductCard';
import { useStoreInfo } from './StoreContext';
import { useT } from './Lang';

type Quote = { items: Array<{ productId: string; price: number; quantity: number; variant: { color: string; size: string } | null }>; subtotal: number; delivery: number; total: number };
type Done = { orderId: string; total: number; name: string };
type Fields = { name: string; phone: string; city: string; address: string; notes: string };
type Problem = { message: string; line?: { id: string; color: string; size: string } };

const EMPTY: Fields = { name: '', phone: '', city: '', address: '', notes: '' };
const SAVED = 'primehub-customer';

const toItems = (lines: SavedLine[]) => lines.map(({ id, color, size, qty }) => ({ id, color, size, qty }));

export default function CartPage() {
  const t = useT();
  const lines = useCart((state) => state.lines);
  const ready = useCartReady();
  const [done, setDone] = useState<Done | null>(null);
  if (done) return <Thanks order={done} />;
  if (!ready) return <div className="wrap min-h-[60vh] pt-6"><h1 className="heading">{t('Cart')}</h1></div>;
  return (
    <>
      {lines.length ? <Order lines={lines} onDone={setDone} /> : <Empty />}
      <Endless />
    </>
  );
}

function Order({ lines, onDone }: { lines: SavedLine[]; onDone: (order: Done) => void }) {
  const t = useT();
  const { delivery, whatsapp } = useStoreInfo();
  const setQty = useCart((state) => state.setQty);
  const country = useCountry((state) => state.code);
  const [pickup, setPickup] = useState(false);
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const [problem, setProblem] = useState<Problem | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [sending, setSending] = useState(false);
  const requestId = useRef('');
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED) ?? 'null');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- saved details exist only in the browser
      if (saved) setFields({ ...EMPTY, ...saved, notes: '' });
    } catch { /* nothing saved */ }
    track('InitiateCheckout', useCart.getState().lines.map((line) => ({ id: line.id, price: line.price, qty: line.qty })));
  }, []);

  // The shop's real price of the moment, checked quietly whenever the cart changes.
  const items = useMemo(() => toItems(lines), [lines]);
  useEffect(() => {
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/orders', { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'quote', items, pickup }) });
        const data = await response.json();
        if (response.ok) { setQuote(data); setProblem(null); } else { setQuote(null); setProblem({ message: data.error, line: data.line }); }
      } catch { /* offline: the numbers on screen stay, and ordering checks again */ }
    }, 250);
    return () => { stop.abort(); clearTimeout(timer); };
  }, [items, pickup]);

  const count = pieces(lines);
  const prices = new Map(quote?.items.map((item) => [`${item.productId}|${item.variant?.color ?? ''}|${item.variant?.size ?? ''}`, item.price]));
  const sum = quote?.subtotal ?? subtotal(lines);
  const charge = quote?.delivery ?? (pickup ? 0 : deliveryFor(count, delivery).charge);
  const total = sum + charge;
  const rose = lines.some((line) => (prices.get(lineKey(line)) ?? line.price) !== line.price);

  const set = (name: keyof Fields) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFields({ ...fields, [name]: event.target.value });
    if (errors[name]) setErrors({ ...errors, [name]: undefined });
  };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const next: typeof errors = {};
    if (fields.name.trim().length < 2) next.name = 'Apna naam likhein';
    if (!pakMobile(fields.phone)) next.phone = 'Poora mobile number likhein, jaise 0300 1234567';
    if (!pickup && fields.city.trim().length < 2) next.city = 'Shehar likhein';
    if (!pickup && fields.address.trim().length < 8) next.address = 'Ghar, gali aur mohalla likhein';
    setErrors(next);
    const wrong = Object.keys(next)[0];
    if (wrong) { form.current?.querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus(); return; }

    setSending(true);
    setProblem(null);
    requestId.current ||= crypto.randomUUID();
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, pickup, customer: fields, requestId: requestId.current, website: new FormData(event.currentTarget).get('website') }),
      });
      const data = await response.json();
      if (!response.ok) {
        // After a clear "no" from the shop the next try is a new one.
        if (response.status === 400) requestId.current = '';
        setProblem({ message: data.error, line: data.line });
        return;
      }
      track('Purchase', lines.map((line) => ({ id: line.id, price: line.price, qty: line.qty })), { eventId: data.orderId, value: data.total });
      try {
        localStorage.setItem(SAVED, JSON.stringify({ name: fields.name, phone: fields.phone, city: fields.city, address: fields.address }));
      } catch { /* private browsing */ }
      onDone({ orderId: data.orderId, total: data.total, name: data.name });
      useCart.getState().clear();
      window.scrollTo(0, 0);
    } catch {
      setProblem({ message: 'Internet ruk gaya. Dobara dabayein, order do dafa nahi hoga.' });
    } finally {
      setSending(false);
    }
  }

  const message = [t('Assalam o Alaikum, ye order karna hai:'), ...lines.map((line) => `${line.qty} x ${line.title}${line.note ? ` (${line.note})` : ''} ${rupees(line.price)}`), `${t('Total')} ${rupees(total)}`].join('\n');

  const list = (
    <ul className="mt-2 divide-y divide-line">
      {lines.map((line) => {
        const key = lineKey(line);
        const bad = problem?.line && lineKey(problem.line) === key;
        return (
          <li key={key} className={`flex gap-3 py-4 ${bad ? '-mx-3 rounded-xl bg-mor-wash px-3' : ''}`}>
            <Link href={productPath(line.id)} className="shrink-0"><Photo src={line.photo} alt="" ratio={1} eager className="!w-[84px] rounded-lg" /></Link>
            <div className="min-w-0 flex-1">
              <h2 className="line-clamp-2 text-[.95rem] leading-snug"><Link href={productPath(line.id)}>{t.title(line.title)}</Link></h2>
              {line.note && <p className="mt-0.5 text-sm font-semibold text-muted">{t(line.note)}</p>}
              <div className="mt-2 flex items-center justify-between gap-2">
                <div role="group" aria-label={t('{0}: tadaad', t.title(line.title))} className="flex items-center rounded-full border border-ink/25 bg-white">
                  <button type="button" onClick={() => setQty(key, line.qty - 1)} aria-label={line.qty > 1 ? t('Kam karein') : t('Cart se nikalein')} className="grid size-11 place-items-center">{line.qty > 1 ? <Minus size={17} aria-hidden="true" /> : <Trash2 size={17} aria-hidden="true" />}</button>
                  <output className="w-7 text-center font-bold tabular-nums">{line.qty}</output>
                  <button type="button" onClick={() => setQty(key, line.qty + 1)} aria-label={t('Zyada karein')} className="grid size-11 place-items-center"><Plus size={17} aria-hidden="true" /></button>
                </div>
                <p className="font-extrabold tabular-nums">{rupees((prices.get(key) ?? line.price) * line.qty)}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );

  // Delivery outside Pakistan is priced by country, so that order is settled on WhatsApp.
  if (country !== 'PK') {
    const { name } = countryOf(country);
    const abroad = [country === 'XX' ? t('Assalam o Alaikum, ye order Pakistan se bahar mangwana hai:') : t('Assalam o Alaikum, ye order {0} mangwana hai:', t(name)), ...lines.map((line) => `${line.qty} x ${line.title}${line.note ? ` (${line.note})` : ''} ${rupees(line.price)}`), t('Cheezon ka total {0}, delivery alag.', rupees(sum))].join('\n');
    return (
      <div className="wrap max-w-2xl pb-4 pt-4 md:pt-10">
        <h1 className="heading">{t('Cart')}</h1>
        {list}
        <div className="mt-4 rounded-2xl bg-blush p-5">
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-xl font-extrabold tabular-nums"><span>{t('Cheezon ka total')}</span><span>{rupees(sum)}</span></p>
          <p className="text-end"><Abroad rupees={sum} /></p>
          <p className="mt-3">{t('Mulk:')} <strong>{t(name)}</strong>. {t('Bahar ki delivery ka kharcha WhatsApp par batayenge, phir order pakka hoga.')}</p>
          {problem && <p role="alert" className="mt-3 font-semibold text-gulabi-dark">{t(problem.message)}</p>}
          <a href={whatsappLink(whatsapp, abroad)} target="_blank" rel="noopener noreferrer" className="btn-main mt-4 w-full">{t('WhatsApp par order karein')}</a>
          <button type="button" onClick={() => useCountry.getState().choose('PK')} className="btn mt-1 w-full text-mor underline underline-offset-4">{t('Pakistan mein mangwana hai')}</button>
        </div>
      </div>
    );
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="wrap grid grid-cols-[minmax(0,1fr)] gap-8 pb-4 pt-4 md:grid-cols-[1.1fr_1fr] md:gap-14 md:pb-0 md:pt-10">
      <section aria-labelledby="cart" className="min-w-0">
        <h1 id="cart" className="heading">{t('Cart')}</h1>
        <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-line">{pickup ? <p className="font-bold text-mor">{t('Dukaan se lene par delivery ka kharcha nahi.')}</p> : <BangleMeter pieces={count} rule={delivery} />}</div>
        {list}
        <Link href="/shop" className="btn-line mt-2 w-full md:w-auto">{t('Aur cheezein dekhein')}</Link>
        {!pickup && delivery.freeFrom > count && <AddOns lines={lines} left={delivery.freeFrom - count} />}
      </section>

      <section aria-labelledby="form" className="min-w-0 md:sticky md:top-[96px] md:self-start">
        <h2 id="form" className="heading">{t('Kahan bhejein?')}</h2>
        <div role="radiogroup" aria-label={t('Kaise lenge')} className="mt-4 grid grid-cols-2 gap-2">
          {[[false, t('Ghar par')], [true, t('Dukaan se khud')]].map(([value, label]) => (
            <button key={String(value)} type="button" role="radio" aria-checked={pickup === value} onClick={() => setPickup(value as boolean)} className={`chip ${pickup === value ? 'border-night bg-night text-white' : 'border-ink/20 bg-white'}`}>{label}</button>
          ))}
        </div>
        <div className="mt-4 space-y-4">
          <Field label={t('Naam')} name="name" error={errors.name} autoComplete="name" value={fields.name} onChange={set('name')} />
          <Field label={t('Mobile number')} name="phone" error={errors.phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" value={fields.phone} onChange={set('phone')} />
          {!pickup && (
            <>
              <Field label={t('Shehar')} name="city" error={errors.city} list="cities" autoComplete="address-level2" value={fields.city} onChange={set('city')} />
              <datalist id="cities">{CITIES.map((city) => <option key={city} value={city} />)}</datalist>
              <Field label={t('Pata: ghar, gali, mohalla')} name="address" error={errors.address} long autoComplete="street-address" value={fields.address} onChange={set('address')} />
            </>
          )}
          <details>
            <summary className="cursor-pointer py-1 font-semibold text-muted">{t('Kuch aur kehna hai?')}</summary>
            <textarea name="notes" rows={2} aria-label={t('Aap ki baat')} value={fields.notes} onChange={set('notes')} className="field mt-2 min-h-[70px] py-3" />
          </details>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] size-px" />
        </div>

        <dl className="mt-6 space-y-2 border-t border-line pt-4 tabular-nums">
          <Row name={t(things(count))} value={rupees(sum)} />
          <Row name={t('Delivery')} value={charge ? rupees(charge) : t('Free')} />
          <div className="flex justify-between border-t border-line pt-3 text-xl font-extrabold"><dt>{t('Total')}</dt><dd>{rupees(total)}</dd></div>
        </dl>
        {rose && <p className="mt-2 text-sm text-muted">{t('Kuch qeemat badal gayi thi, upar aaj ki qeemat hai.')}</p>}
        {problem && <p role="alert" className="mt-4 rounded-xl bg-gulabi-wash p-4 font-semibold text-gulabi-dark">{t(problem.message)}</p>}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 pb-[calc(var(--safe-b)+.7rem)] pt-2.5 md:static md:mt-5 md:border-0 md:bg-transparent md:p-0">
          <button type="submit" disabled={sending || Boolean(problem?.line)} className="btn-main w-full !min-h-[52px] text-[1.05rem]">{sending ? t('Order ja raha hai...') : <>{t('Order karein')} <span className="tabular-nums">{rupees(total)}</span></>}</button>
        </div>
        <p className="mt-3 text-center text-sm text-muted">{t('Abhi koi paisa nahi. Paise cheez milne par dein.')}</p>
        <a href={whatsappLink(whatsapp, message)} target="_blank" rel="noopener noreferrer" className="btn mt-1 w-full text-mor underline underline-offset-4">{t('Ya yehi order WhatsApp par bhejein')}</a>
      </section>
    </form>
  );
}

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string;
  name: string;
  error?: string;
  long?: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
};

function Field({ label, name, error, long, value, onChange, autoComplete, ...input }: FieldProps) {
  const t = useT();
  const id = `f-${name}`;
  const shared = { id, name, value, onChange, autoComplete, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold">{label}</label>
      {long ? <textarea {...shared} rows={3} className="field min-h-[88px] py-3" /> : <input {...input} {...shared} className="field" />}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-gulabi-dark">{t(error)}</p>}
    </div>
  );
}

function Row({ name, value }: { name: string; value: string }) {
  return <div className="flex justify-between"><dt className="text-muted">{name}</dt><dd className="font-semibold">{value}</dd></div>;
}

function Empty() {
  const t = useT();
  return (
    <div className="wrap grid place-items-center pb-4 pt-10 text-center">
      <div>
        <svg viewBox="0 0 120 90" className="mx-auto w-40" fill="none" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={36 + i * 12} cy="45" r="30" stroke="#D8C3BC" strokeWidth="1.6" strokeDasharray="4 4" />)}
        </svg>
        <h1 className="heading mt-4">{t('Cart abhi khali hai')}</h1>
        <p className="mt-2 text-muted">{t('Choori chunein, size dabayein, Add to Cart. Bas.')}</p>
        <Link href="/shop" className="btn-main mt-6">{t('Choorian dekhein')}</Link>
      </div>
    </div>
  );
}

function Thanks({ order }: { order: Done }) {
  const t = useT();
  const { whatsapp } = useStoreInfo();
  const code = order.orderId.slice(0, 8).toUpperCase();
  return (
    <div className="wrap grid min-h-[70vh] place-items-center py-12 text-center">
      <div className="max-w-md">
        <Urdu word="shukriya" label={t('Shukriya')} className="mx-auto h-24 text-mor" />
        <h1 className="heading mt-5">{t('{0}, order mil gaya', order.name.split(' ')[0])}</h1>
        <p className="mt-3 text-lg">{t('Order number')} <strong className="tabular-nums">{code}</strong><span className="block">{t('Total')} <strong className="tabular-nums">{rupees(order.total)}</strong></span></p>
        <p className="mt-2 text-muted">{t('Hum call ya WhatsApp par order pakka karenge. Phir 3 se 5 din mein pohanch jayega. Paise tab dein jab cheez mil jaye.')}</p>
        <a href={whatsappLink(whatsapp, t('Assalam o Alaikum, maine website par order kiya hai. Order number {0}.', code))} target="_blank" rel="noopener noreferrer" className="btn-main mt-6 w-full">{t('WhatsApp par foran pakka karein')}</a>
        <Link href="/track" className="btn-line mt-3 w-full">{t('Order track karein')}</Link>
      </div>
    </div>
  );
}
