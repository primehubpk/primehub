import { admin } from '@/lib/adminRoute';
import { getTracks, saveTracks } from '@/lib/music';
import { FormError, saveSetting, type Payload } from '@/lib/products';
import { refreshStore, settingRows } from '@/lib/store';
import { toSettings } from '@/lib/catalog';

export const runtime = 'nodejs';

const docs = async () => Object.fromEntries((await settingRows(['main', 'general', 'contact', 'policy'], true)).map((row) => [row.id, (row.payload ?? {}) as Payload]));

export const GET = admin(async () => ({ settings: toSettings(await docs()), tracks: await getTracks().catch(() => []) }));

export const PUT = admin(async (request) => {
  const { settings, tracks } = await request.json();
  if (tracks) await saveTracks(tracks);
  if (!settings) return;
  const phone = String(settings.whatsapp ?? '').replace(/\D/g, '').replace(/^0/, '92');
  const charge = Math.round(Number(settings.delivery?.charge));
  const freeFrom = Math.round(Number(settings.delivery?.freeFrom));
  if (!/^92\d{10}$/.test(phone)) throw new FormError('WhatsApp number poora likhein, jaise 0300 1234567.');
  if (!(charge >= 0 && charge <= 5000) || !(freeFrom >= 0 && freeFrom <= 100)) throw new FormError('Delivery ke number theek karein.');
  const before = await docs();
  const { returns = '', privacy = '', terms = '' } = settings.policies ?? {};
  await saveSetting('main', {
    ...before.main,
    whatsappNumber: phone,
    announcementText: String(settings.announcement ?? '').trim().slice(0, 140),
    deliveryCharge: charge,
    freeDelivery: { ...before.main?.freeDelivery, enabled: freeFrom > 0, itemThreshold: freeFrom || before.main?.freeDelivery?.itemThreshold || 5 },
    storePolicyInfo: String(terms),
    show3dRod: settings.rod === true,
  });
  await saveSetting('contact', { ...before.contact, whatsappNumber: phone, physicalAddress: String(settings.address ?? '').trim() });
  await saveSetting('policy', { ...before.policy, returnPolicy: String(returns), privacyPolicy: String(privacy) });
  refreshStore();
});
