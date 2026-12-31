'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useCart } from '@/lib/cart';
import { useMine } from '@/lib/mine';
import { META_PIXEL_ID, TIKTOK_PIXEL_ID } from '@/lib/track';
import { useUi } from '@/lib/ui';

/** Things that start once in the browser: saved cart, visit count, ad pixels, app shell. */
export default function ClientStart() {
  const path = usePathname();

  useEffect(() => {
    void useCart.persist.rehydrate();
    void useMine.persist.rehydrate();
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    // Pixels wait until the page has finished its own work.
    const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 2500));
    idle(() => { loadPixels(); countVisit(); });
  }, []);

  useEffect(() => {
    // A new page closes any open sheet.
    useUi.setState({ picking: null, photoSearch: false });
    window.fbq?.('trackSingle', META_PIXEL_ID, 'PageView');
    window.ttq?.page?.();
  }, [path]);

  return null;
}

function countVisit() {
  try {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
    if (localStorage.getItem('primehub-visit') === today) return;
    let device = localStorage.getItem('primehub-device');
    if (!device) localStorage.setItem('primehub-device', (device = crypto.randomUUID()));
    const referrer = document.referrer.toLowerCase();
    const tag = new URLSearchParams(location.search).get('utm_source')?.toLowerCase() ?? '';
    const source = ['tiktok', 'facebook', 'instagram', 'whatsapp', 'youtube', 'google'].find((name) => tag.includes(name) || referrer.includes(name)) ?? (referrer && !referrer.includes(location.host) ? 'other' : 'direct');
    void fetch('/api/visit', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: device, source }) })
      .then((response) => { if (response.ok) localStorage.setItem('primehub-visit', today); })
      .catch(() => undefined);
  } catch {
    // Private browsing: the visit is simply not counted.
  }
}

function addScript(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function loadPixels() {
  // Previews and local copies must not send fake visits to the real ad accounts.
  if (!/(^|\.)primehubmall\.com$/.test(location.hostname) || window.fbq) return;
  /* eslint-disable @typescript-eslint/no-explicit-any -- vendor bootstrap shapes */
  const fbq: any = (...args: unknown[]) => (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args));
  Object.assign(fbq, { queue: [], push: fbq, loaded: true, version: '2.0' });
  window.fbq = window._fbq = fbq;
  addScript('https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', META_PIXEL_ID);
  fbq('trackSingle', META_PIXEL_ID, 'PageView');

  const w = window as any;
  w.TiktokAnalyticsObject = 'ttq';
  const ttq: any = (w.ttq = w.ttq || []);
  ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
  for (const method of ttq.methods) ttq[method] = (...args: unknown[]) => ttq.push([method, ...args]);
  ttq._i = { [TIKTOK_PIXEL_ID]: Object.assign([], { _u: 'https://analytics.tiktok.com/i18n/pixel/events.js' }) };
  ttq._t = { [TIKTOK_PIXEL_ID]: Date.now() };
  ttq._o = { [TIKTOK_PIXEL_ID]: {} };
  addScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${TIKTOK_PIXEL_ID}&lib=ttq`);
  ttq.page();
}
