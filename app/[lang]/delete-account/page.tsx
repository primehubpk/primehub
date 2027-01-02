import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';
import { whatsappLink } from '@/lib/text';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Delete your account and data', robots: { index: false }, alternates: { canonical: '/delete-account' } };

/** Google Play asks for this page. It stays in English because the Play team reads it. */
export default async function Page() {
  const { settings } = await getStore();
  return (
    <TextPage title="Delete your account and data" intro="For users of the PrimeHub app and PrimeHubMall website. New orders do not need an account; older accounts can still be deleted here.">
      <h2 className="mt-8 font-bold">How to ask</h2>
      <ol className="mt-2 list-decimal space-y-1 ps-5 text-ink/85">
        <li>Send us a WhatsApp message that says “Account Deletion Request”.</li>
        <li>Tell us the email address or phone number you used, so we can check it is yours.</li>
        <li>We delete the account and confirm to you on WhatsApp.</li>
      </ol>
      <h2 className="mt-6 font-bold">What is deleted</h2>
      <p className="mt-1 text-ink/85">Your account profile, saved details and other personal information linked to the account.</p>
      <h2 className="mt-6 font-bold">What may be kept</h2>
      <p className="mt-1 text-ink/85">Completed order and payment records, where they are needed for law, accounting, fraud prevention or disputes.</p>
      <a href={whatsappLink(settings.whatsapp, 'Account Deletion Request')} target="_blank" rel="noopener noreferrer" className="btn-main mt-8">Send the request</a>
    </TextPage>
  );
}
