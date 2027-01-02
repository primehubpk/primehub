import type { Metadata } from 'next';
import SkillCard from '@/components/store/SkillCard';
import { type LangParams, pageT } from '@/lib/lang/server';
import { getSkills } from '@/lib/skills';
import { getStore } from '@/lib/store';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Prime Skills', description: 'Online Quran class aur apni website.', alternates: { canonical: '/skills' } };

export default async function SkillsPage(props: LangParams) {
  const t = await pageT(props);
  const [skills, { settings }] = await Promise.all([getSkills(), getStore()]);
  return (
    <div className="wrap pt-6 md:pt-10">
      <h1 className="heading">{t('Prime Skills')}</h1>
      <p className="mt-1 text-lg text-muted">{t('Quran ki class ho ya apni website, seedha WhatsApp par baat karein.')}</p>
      {skills.length
        ? <ul className="mt-6 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{skills.map((skill) => <li key={skill.id}><SkillCard skill={skill} whatsapp={settings.whatsapp} heading="h2" /></li>)}</ul>
        : <p className="py-20 text-center text-muted">{t('Abhi koi class ya service nahi lagi.')}</p>}
    </div>
  );
}
