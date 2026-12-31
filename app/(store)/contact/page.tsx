import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';
import { whatsappLink } from '@/lib/text';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Raabta', alternates: { canonical: '/contact' } };

export default async function Page() {
  const { settings } = await getStore();
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address.replace(/\s+/g, ' '))}`;
  return (
    <TextPage title="Raabta" intro="WhatsApp sab se tez hai.">
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={whatsappLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-rani">WhatsApp karein</a>
        <a href={`tel:+${settings.whatsapp}`} className="btn-line">Call karein</a>
      </div>
      {settings.address && (
        <section className="mt-10">
          <h2 className="font-display text-2xl">Dukaan</h2>
          <address className="mt-2 whitespace-pre-line not-italic leading-relaxed">{settings.address}</address>
          <a href={map} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block py-2 font-bold text-rani underline underline-offset-4">Naqshe par dekhein</a>
        </section>
      )}
    </TextPage>
  );
}
