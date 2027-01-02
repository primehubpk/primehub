'use client';

import { MessageCircle } from 'lucide-react';
import { whatsappLink } from '@/lib/text';
import type { Skill } from '@/lib/skills';
import { useT } from './Lang';

/** The whole card opens WhatsApp with the teacher or the website team. */
export default function SkillCard({ skill, whatsapp, heading: Heading = 'h3' }: { skill: Skill; whatsapp: string; heading?: 'h2' | 'h3' }) {
  const t = useT();
  return (
    <a href={whatsappLink(skill.whatsapp || whatsapp, `${t('Assalam o Alaikum, mujhe is ke baare mein poochna hai:')} ${skill.title}`)} target="_blank" rel="noopener noreferrer" className="group flex h-full flex-col">
      {/* eslint-disable-next-line @next/next/no-img-element -- ready-made webp; Vercel's optimiser costs money */}
      <img src={skill.photo} alt="" width={960} height={720} loading="lazy" decoding="async" className="block aspect-[4/3] w-full rounded-2xl bg-line/40 object-contain shadow-[0_14px_30px_-16px_rgba(70,30,20,.45)] transition-transform duration-500 group-hover:-translate-y-1" />
      <Heading className="mt-3 font-display text-2xl leading-tight md:text-2xl">{t(skill.title)}</Heading>
      <p className="mt-1 text-[.95rem] leading-snug text-muted">{t(skill.text)}</p>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-3 font-bold text-mor"><MessageCircle size={18} aria-hidden="true" /> {t('WhatsApp par poochein')}</span>
    </a>
  );
}
