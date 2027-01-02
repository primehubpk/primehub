'use client';

import { MessageCircle, Phone } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { AdminOrder } from '@/app/api/admin/orders/route';
import Photo from '@/components/store/Photo';
import { useNumbers } from '@/lib/adminNumbers';
import { rupees, whatsappLink } from '@/lib/text';
import { call, say } from './api';
import { Said } from './ui';

const STATUS = { pending: 'Naya', processing: 'Pack ho raha', shipped: 'Bhej diya', delivered: 'Pohanch gaya', cancelled: 'Cancel' } as const;
type Status = keyof typeof STATUS;
/** What he would write on WhatsApp at each step. */
const SAY: Record<Status, string> = {
  pending: 'mila hai. Kya ye order pakka hai?',
  processing: 'pack ho raha hai.',
  shipped: 'bhej diya hai. 3 se 5 din mein pohanch jayega.',
  delivered: 'pohanch gaya? Sab theek mila?',
  cancelled: 'cancel kar diya hai.',
};
const codeOf = (order: AdminOrder) => order.id.slice(0, 8).toUpperCase();
type Stats = { visitsToday: number | null; visitsWeek: number | null; newOrders: number };

export default function OrdersTab() {
  const [status, setStatus] = useState<Status | ''>('');
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ text: string; undo: () => void } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => { call<Stats>('stats').then(setStats).catch(() => undefined); }, [orders]);
  const load = useCallback(async (next: number, filter: string) => {
    setError('');
    try {
      const data = await call<{ orders: AdminOrder[]; more: boolean }>(`orders?status=${filter}&page=${next}`);
      setOrders((before) => (next ? [...(before ?? []), ...data.orders] : data.orders));
      setMore(data.more);
      setPage(next);
    } catch (problem) { setError(say(problem)); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loading from the server
  useEffect(() => { void load(0, status); }, [load, status]);

  const change = async (order: AdminOrder, next: Status) => {
    setError('');
    setDone(null);
    try {
      await call('orders', 'PATCH', { id: order.id, status: next });
      setOrders((list) => list?.map((item) => (item.id === order.id ? { ...item, status: next } : item)) ?? null);
      setDone({ text: `Order ${codeOf(order)}: ${STATUS[next]}. Save ho gaya.`, undo: () => void change({ ...order, status: next }, order.status as Status) });
    } catch (problem) { setError(say(problem)); }
  };

  return (
    <div className="space-y-4">
      <h1 className="heading">Orders</h1>
      {stats && (
        <dl className="grid grid-cols-3 divide-x divide-line rounded-2xl bg-white py-3 text-center ring-1 ring-line">
          {[['Naye orders', stats.newOrders], ['Aaj ke log', stats.visitsToday], ['7 din ke log', stats.visitsWeek]].map(([name, value]) => (
            <div key={name} className="flex flex-col-reverse"><dt className="text-sm text-muted">{name}</dt><dd className="text-2xl font-extrabold tabular-nums">{value ?? '?'}</dd></div>
          ))}
        </dl>
      )}
      <div role="radiogroup" aria-label="Kaun se orders" className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4">
        {(['', ...Object.keys(STATUS)] as Array<Status | ''>).map((key) => (
          <button key={key} type="button" role="radio" aria-checked={status === key} onClick={() => { setOrders(null); setDone(null); setStatus(key); }} className={`chip shrink-0 ${status === key ? 'border-night bg-night text-white' : 'border-ink/20 bg-white'}`}>{key ? STATUS[key] : 'Sab'}</button>
        ))}
      </div>
      <Said text={done?.text ?? ''} error={error} undo={done?.undo} />
      {!orders && !error && <p className="py-10 text-center text-muted">Orders aa rahe hain...</p>}
      {orders?.length === 0 && <p className="py-10 text-center text-muted">Yahan abhi koi order nahi.</p>}
      <ul className="space-y-4">{orders?.map((order) => <Order key={order.id} order={order} onChange={change} />)}</ul>
      {more && <button type="button" className="btn-line w-full" onClick={() => load(page + 1, status)}>Purane orders</button>}
    </div>
  );
}

function Order({ order, onChange }: { order: AdminOrder; onChange: (order: AdminOrder, next: Status) => void }) {
  const { customer } = order;
  const numbers = useNumbers((state) => state.numbers);
  const phone = customer.phone ?? '';
  const code = codeOf(order);
  const message = `Assalam o Alaikum ${customer.name ?? ''}, PrimeHubMall se. Aap ka order ${code} (${rupees(order.total)}) ${SAY[order.status as Status] ?? SAY.pending}`;
  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-line">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold tabular-nums">{code}{order.source === 'preview-test' && <span className="ml-2 rounded bg-genda/30 px-2 py-0.5 text-xs">Test</span>}</h2>
          <p className="text-sm text-muted">{new Date(order.createdAt).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' })}</p>
        </div>
        <select aria-label={`Order ${code} ki haalat`} value={order.status} onChange={(event) => onChange(order, event.target.value as Status)} className={`field !min-h-[44px] !w-auto font-bold ${order.status === 'pending' ? 'border-mor text-mor' : ''}`}>
          {Object.entries(STATUS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className="mt-3 border-t border-line pt-3">
        <p className="font-bold">{customer.name}</p>
        <p>{order.pickup ? 'Dukaan se khud lenge' : [customer.address, customer.city].filter(Boolean).join(', ')}</p>
        {customer.notes && <p className="mt-1 rounded-lg bg-page p-2 text-sm">{customer.notes}</p>}
        <div className="mt-3 flex gap-2">
          <a href={`tel:${phone}`} className="btn-line min-h-[44px] flex-1 px-2"><Phone size={18} aria-hidden="true" />{phone}</a>
          <a href={whatsappLink(phone, message)} target="_blank" rel="noopener noreferrer" className="btn min-h-[44px] flex-1 bg-mor px-2 text-white"><MessageCircle size={18} aria-hidden="true" />WhatsApp</a>
        </div>
      </div>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {order.items.map((item, index) => (
          <li key={index} className="flex items-center gap-3 py-3">
            {item.image && <Photo src={item.image} alt="" ratio={1} className="!w-16 shrink-0 rounded-lg" />}
            <p className="min-w-0 flex-1 text-[.95rem] leading-snug">{item.productId && numbers?.[item.productId] && <strong className="text-mor-dark">PH-{numbers[item.productId]} </strong>}{item.title}<strong className="block text-sm">{[item.variant?.color, item.variant?.size].filter((part) => part && part !== 'As shown').join(', ')}</strong></p>
            <p className="shrink-0 text-right font-bold tabular-nums">{item.quantity} x {rupees(item.price ?? 0)}</p>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-line pt-3 tabular-nums"><span className="text-muted">Delivery {order.deliveryCharge ? rupees(order.deliveryCharge) : 'free'}</span><strong className="text-lg">{rupees(order.total)}</strong></p>
    </li>
  );
}
