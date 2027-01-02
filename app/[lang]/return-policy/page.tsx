import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';
import { whatsappLink } from '@/lib/text';
import { policy } from '@/lib/lang/policies';
import { type LangParams, pageT } from '@/lib/lang/server';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Wapsi aur toot phoot', alternates: { canonical: '/return-policy' } };

const STEPS = ['Parcel kholte waqt shuru se video banayein.', 'Kuch toota ho to 24 ghante ke andar WhatsApp par video bhejein.', 'Hum badal kar bhejte hain ya paise wapas karte hain.'];

export default async function Page(props: LangParams) {
  const t = await pageT(props);
  const { settings } = await getStore();
  return (
    <TextPage title={t('Wapsi aur toot phoot')} intro={t('Kaanch nazuk hota hai. Toot jaye to nuqsan aap ka nahi.')} lines={policy(settings.policies.returns, t.lang)}>
      <ol className="mt-6 space-y-3">
        {STEPS.map((step, index) => (
          <li key={step} className="flex items-start gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-night font-bold text-white">{index + 1}</span><span className="pt-1">{t(step)}</span></li>
        ))}
      </ol>
      <a href={whatsappLink(settings.whatsapp, t('Assalam o Alaikum, mere parcel mein masla hai. Video bhej rahi hoon.'))} target="_blank" rel="noopener noreferrer" className="btn-main mt-6">{t('WhatsApp karein')}</a>
    </TextPage>
  );
}
