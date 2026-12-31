import 'server-only';
import { unstable_cache } from 'next/cache';
import { read, readAll, remove, upsert } from './db';
import { photoUrl } from './images';

/** A Prime Skills service: a Quran class or a website. Asked for on WhatsApp, never put in the cart. */
export type Skill = { id: string; title: string; text: string; whatsapp: string; photo: string; active: boolean };
export type SkillForm = Skill & { order: number };

type Payload = Record<string, unknown>;
type Row = { id: string; payload: Payload | null };

/**
 * The five services on the shop today, in clean words and with their new pictures. As soon as one
 * is saved in the new admin (`edited`), what was typed there is shown instead.
 */
const KNOWN: Array<{ match: RegExp; title: string; text: string; photo: string }> = [
  { match: /hafiza/i, title: 'Hafiza Ayesha Sadiqa', text: 'Quran hifz aur nazra ki class. 3 din free.', photo: '/art/hifz.webp' },
  { match: /tajweed quran/i, title: 'Alma, Tajweed teacher', text: 'Quran tajweed ke sath. 3 din free trial.', photo: '/art/tajweed.webp' },
  { match: /quran/i, title: 'Online Quran class', text: 'Bachon aur khawateen ke liye, female teacher ke sath. Qaida, nazra, namaz aur duas. 3 din free trial.', photo: '/art/quran.webp' },
  { match: /rent/i, title: 'Website kiraye par', text: 'Bani banayi website mahana kiraye par lein.', photo: '/art/rent.webp' },
  { match: /website/i, title: 'Apni website banwayein', text: 'Pasand ka design chunein, hum usay aap ki apni website bana denge.', photo: '/art/website.webp' },
];

const words = (value: unknown) => String(value ?? '').trim();

function toSkill({ id, payload }: Row): SkillForm {
  const row = payload ?? {};
  const known = row.edited === true ? undefined : KNOWN.find((item) => item.match.test(words(row.title)));
  return {
    id,
    title: known?.title ?? words(row.title),
    text: known?.text ?? words(row.subtitle),
    whatsapp: words(row.whatsapp).replace(/\D/g, '').replace(/^0/, '92'),
    photo: known?.photo ?? (words(row.thumbnailUrl).startsWith('/') ? words(row.thumbnailUrl) : photoUrl(words(row.thumbnailUrl))),
    active: row.active !== false,
    order: Number(row.sortOrder) || 0,
  };
}

const sorted = (rows: Row[]) => rows.map(toSkill).filter((skill) => skill.title).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

const cached = unstable_cache(async () => sorted(await readAll<Row>('prime_skills', { select: 'id,payload' })).filter((skill) => skill.active), ['skills-v1'], { tags: ['store'], revalidate: 3600 });

/** A problem here must never take the shop down with it. */
export const getSkills = (): Promise<Skill[]> => cached().catch(() => []);

export const allSkills = async () => sorted(await readAll<Row>('prime_skills', { select: 'id,payload' }, { service: true }));

export async function saveSkill(skill: SkillForm) {
  const [before] = await read<Row>('prime_skills', { select: 'id,payload', id: `eq.${skill.id}` }, { service: true });
  const now = new Date().toISOString();
  const payload = {
    createdAt: now, buttonText: 'Contact on WhatsApp', mediaType: 'image', externalUrl: '', packages: [], price: 0, ...before?.payload,
    title: skill.title, subtitle: skill.text, whatsapp: skill.whatsapp, thumbnailUrl: skill.photo, active: skill.active, sortOrder: skill.order, edited: true, updatedAt: now,
  };
  await upsert('prime_skills', { id: skill.id, title: skill.title, description: skill.text, price: payload.price, image_url: skill.photo, active: skill.active, payload, authoritative_source: 'supabase', mirror_status: 'synced', updated_at: now });
}

export const removeSkill = (id: string) => remove('prime_skills', [id]);
