'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import TextPage from './TextPage';
import { useT } from './Lang';

type Status = { type: 'settings'; allowed: boolean; enabled: boolean; supported: boolean };
type Bridge = { postMessage(message: string): void; onmessage?: ((event: { data: string }) => void) | null };

declare global {
  interface Window { PrimeHubNative?: Bridge }
}

const ask = (message: object) => window.PrimeHubNative?.postMessage(JSON.stringify(message));

/** Opened from inside the PrimeHub Android app; the switch itself lives in the app. */
export default function NotificationSettings() {
  const t = useT();
  const inApp = useSyncExternalStore(() => () => undefined, () => Boolean(window.PrimeHubNative), () => false);
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const bridge = window.PrimeHubNative;
    if (!bridge) return;
    const onMessage = (event: { data: string }) => {
      try {
        const data = JSON.parse(event.data) as Status;
        if (data.type === 'settings') setStatus(data);
      } catch { /* not a message for this page */ }
    };
    const refresh = () => ask({ action: 'settings' });
    bridge.onmessage = onMessage;
    refresh();
    window.addEventListener('focus', refresh);
    return () => { window.removeEventListener('focus', refresh); if (bridge.onmessage === onMessage) bridge.onmessage = null; };
  }, []);

  return (
    <TextPage title={t('Notifications')} intro={t('Din mein do dafa se zyada nahi: ek achi choori subah, ek shaam ko.')}>
      {!inApp && <p className="mt-5 text-muted">{t('Ye setting PrimeHub ki Android app mein khulti hai.')}</p>}
      {inApp && !status && <p className="mt-5 text-muted">{t('Setting dekh rahe hain...')}</p>}
      {status && (
        <label className="mt-6 flex items-center justify-between gap-4 rounded-2xl bg-white p-4 font-bold ring-1 ring-line">
          {t('Notifications')}
          <input type="checkbox" checked={status.enabled && status.allowed} onChange={(event) => ask({ action: 'toggle', enabled: event.target.checked })} className="size-6 accent-mor" />
        </label>
      )}
      {status && !status.allowed && <p className="mt-3 text-sm text-mor-dark">{t('Phone ne notifications band ki hui hain. On karein to phone ki setting khulegi.')}</p>}
    </TextPage>
  );
}
