import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';
import { whatsappLink } from '@/lib/text';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Wapsi aur toot phoot', alternates: { canonical: '/return-policy' } };

const STEPS = ['Parcel kholte waqt shuru se video banayein.', 'Kuch toota ho to 24 ghante ke andar WhatsApp par video bhejein.', 'Hum badal kar bhejte hain ya paise wapas karte hain.'];

export default async function Page() {
  const { settings } = await getStore();
  return (
    <TextPage title="Wapsi aur toot phoot" intro="Kaanch nazuk hota hai. Toot jaye to nuqsan aap ka nahi." text={settings.policies.returns}>
      <ol className="mt-6 space-y-3">
        {STEPS.map((step, index) => (
          <li key={step} className="flex items-start gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-night font-bold text-white">{index + 1}</span><span className="pt-1">{step}</span></li>
        ))}
      </ol>
      <a href={whatsappLink(settings.whatsapp, 'Assalam o Alaikum, mere parcel mein masla hai. Video bhej rahi hoon.')} target="_blank" rel="noopener noreferrer" className="btn-main mt-6">WhatsApp karein</a>
    </TextPage>
  );
}
