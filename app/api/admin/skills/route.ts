import { randomBytes } from 'node:crypto';
import { admin } from '@/lib/adminRoute';
import { FormError } from '@/lib/products';
import { allSkills, removeSkill, saveSkill } from '@/lib/skills';
import { refreshStore } from '@/lib/store';

export const runtime = 'nodejs';

export const GET = admin(async () => ({ skills: await allSkills() }));

export const POST = admin(async (request) => {
  const body = await request.json();
  const title = String(body.title ?? '').trim().slice(0, 80);
  const whatsapp = String(body.whatsapp ?? '').replace(/\D/g, '').replace(/^0/, '92');
  if (title.length < 3) throw new FormError('Naam likhein.');
  if (!/^92\d{10}$/.test(whatsapp)) throw new FormError('WhatsApp number poora likhein, jaise 0300 1234567.');
  if (!body.photo) throw new FormError('Ek photo lagayein.');
  await saveSkill({
    id: String(body.id || `skill-${Date.now().toString(36)}${randomBytes(3).toString('hex')}`),
    title, whatsapp, text: String(body.text ?? '').trim().slice(0, 300), photo: String(body.photo), active: body.active !== false, order: Math.trunc(Number(body.order)) || 0,
  });
  refreshStore();
});

export const DELETE = admin(async (request) => {
  const { id } = await request.json();
  if (!id) throw new FormError('Pehle ek chunein.');
  await removeSkill(String(id));
  refreshStore();
});
