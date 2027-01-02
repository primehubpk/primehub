import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';
import { whatsappLink } from '@/lib/text';
import { type LangParams, pageT } from '@/lib/lang/server';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Raabta', alternates: { canonical: '/contact' } };

export default async function Page(props: LangParams) {
  const t = await pageT(props);
  const { settings } = await getStore();
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address.replace(/\s+/g, ' '))}`;
  return (
    <TextPage title={t('Raabta')} intro={t('WhatsApp sab se tez hai.')}>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={whatsappLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-main">{t('WhatsApp karein')}</a>
        <a href={`tel:+${settings.whatsapp}`} className="btn-line">{t('Call karein')}</a>
      </div>
      {settings.address && (
        <section className="mt-10">
          <h2 className="font-display text-2xl">{t('Dukaan')}</h2>
          <address className="mt-2 whitespace-pre-line not-italic leading-relaxed">{settings.address}</address>
          <a href={map} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block py-2 font-bold text-mor underline underline-offset-4">{t('Naqshe par dekhein')}</a>
        </section>
      )}
    </TextPage>
  );
}
