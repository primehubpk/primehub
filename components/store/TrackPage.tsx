'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';
import { useKept } from '@/lib/back';
import type { TrackedOrder } from '@/app/api/orders/track/route';
import { sizeInfo } from '@/lib/sizes';
import { rupees, whatsappLink } from '@/lib/text';
import Photo from './Photo';
import { useStoreInfo } from './StoreContext';
import { useT } from './Lang';

const STEPS = [
  { key: 'pending', label: 'Mil gaya' },
  { key: 'processing', label: 'Pack ho raha hai' },
  { key: 'shipped', label: 'Raaste mein' },
  { key: 'delivered', label: 'Pohanch gaya' },
];

export default function TrackPage() {
  const t = useT();
  const { whatsapp } = useStoreInfo();
  const [phone, setPhone] = useKept('phone', '');
  const [orders, setOrders] = useKept<TrackedOrder[] | null>('orders', null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setOrders(null);
    try {
      const response = await fetch('/api/orders/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }) });
      const data = await response.json();
      if (response.ok) setOrders(data.orders); else setError(data.error);
    } catch {
      setError('Internet ruk gaya. Dobara koshish karein.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap max-w-2xl pt-5 md:pt-10">
      <h1 className="heading">{t('Mera order kahan hai?')}</h1>
      <form onSubmit={submit} noValidate className="mt-5">
        <label htmlFor="phone" className="mb-1.5 block font-bold">{t('Jis mobile number se order kiya tha')}</label>
        <div className="flex gap-2">
          <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" value={phone} onChange={(event) => setPhone(event.target.value)} aria-invalid={Boolean(error)} aria-describedby="track-error" className="field min-w-0 flex-1" />
          <button type="submit" disabled={busy} className="btn-main shrink-0">{busy ? t('Dekh rahe hain') : t('Dekhein')}</button>
        </div>
        <p id="track-error" role="alert" className="mt-2 font-semibold text-gulabi-dark">{t(error)}</p>
      </form>
      {orders?.length === 0 && (
        <div className="mt-4 rounded-2xl bg-white p-5 ring-1 ring-line">
          <p className="font-bold">{t('Is number par koi order nahi mila.')}</p>
          <p className="mt-1 text-muted">{t('Shayad doosre number se kiya tha. WhatsApp par pooch lein.')}</p>
          <a href={whatsappLink(whatsapp, t('Assalam o Alaikum, mujhe apne order ka poochna hai.'))} target="_blank" rel="noopener noreferrer" className="btn-line mt-4">{t('WhatsApp karein')}</a>
        </div>
      )}
      <ul className="mt-4 space-y-5">{orders?.map((order) => <OrderCard key={order.id} order={order} />)}</ul>
    </div>
  );
}

function OrderCard({ order }: { order: TrackedOrder }) {
  const t = useT();
  const at = STEPS.findIndex((step) => step.key === order.status);
  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-line md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-bold tabular-nums">{t('Order')} {order.id.slice(0, 8).toUpperCase()}</h2>
        <p className="text-sm text-muted">{new Date(order.date).toLocaleDateString(t.lang === 'ur' ? 'ur-PK-u-nu-latn' : 'en-PK', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' })}</p>
      </div>
      {order.status === 'cancelled' ? <p className="mt-3 font-bold text-mor-dark">{t('Ye order cancel ho gaya.')}</p> : (
        <ol className="mt-4 grid grid-cols-4 gap-1">
          {STEPS.map((step, index) => (
            <li key={step.key} aria-current={index === at ? 'step' : undefined} className={`border-t-4 pt-2 text-xs font-semibold leading-tight sm:text-sm ${index <= at ? 'border-mor text-mor' : 'border-line text-muted'}`}>{t(step.label)}</li>
          ))}
        </ol>
      )}
      <ul className="mt-4 divide-y divide-line">
        {order.items.map((item, index) => (
          <li key={index} className="flex flex-wrap items-center gap-3 py-3">
            {item.photo && <Photo src={item.photo} alt="" ratio={1} className="!w-14 shrink-0 rounded-lg" />}
            <p className="min-w-0 flex-1 text-[.95rem] leading-snug">{t.title(item.title)}<span className="block text-sm text-muted">{[t(sizeInfo(item.size).short), t('{0} pc', item.qty)].filter(Boolean).join(', ')}</span></p>
            {order.status === 'delivered' && item.id && <Review orderId={order.id} productId={item.id} />}
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-line pt-3 font-extrabold tabular-nums"><span>{t('Total')}</span><span>{rupees(order.total)}</span></p>
    </li>
  );
}

function Review({ orderId, productId }: { orderId: string; productId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    try {
      const response = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, productId, rating, comment }) });
      const data = await response.json();
      setSent(response.ok);
      setMessage(response.ok ? 'Shukriya, aap ki raaye mil gayi.' : data.error);
    } catch {
      setMessage('Internet ruk gaya. Dobara koshish karein.');
    }
  }

  if (sent) return <p role="status" className="w-full font-semibold text-mor">{message}</p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn-line min-h-[44px] px-4 text-sm">{t('Raaye dein')}</button>;
  return (
    <form onSubmit={send} className="w-full space-y-3 rounded-xl bg-page p-3">
      <div role="radiogroup" aria-label={t('Sitare')} className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={n === rating} aria-label={t('{0} sitare', n)} onClick={() => setRating(n)} className="grid size-11 place-items-center text-genda"><Star size={26} fill={n <= rating ? 'currentColor' : 'none'} aria-hidden="true" /></button>
        ))}
      </div>
      <textarea aria-label={t('Aap ki raaye')} value={comment} onChange={(event) => setComment(event.target.value)} rows={2} placeholder={t('Choori kaisi lagi?')} className="field py-3" />
      {message && <p role="alert" className="text-sm font-semibold text-gulabi-dark">{message}</p>}
      <button type="submit" className="btn-main min-h-[44px] w-full">{t('Bhej dein')}</button>
    </form>
  );
}
