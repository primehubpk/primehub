import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';
import { policy } from '@/lib/lang/policies';
import { type LangParams, pageT } from '@/lib/lang/server';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Privacy', alternates: { canonical: '/privacy-policy' } };

export default async function Page(props: LangParams) {
  const t = await pageT(props);
  const { settings } = await getStore();
  return (
    <TextPage title={t('Privacy')} lines={policy(settings.policies.privacy, t.lang)}>
      <p className="mt-4 text-ink/85">{t('Photo se dhoondne wali photo aap ke phone par hi rehti hai, hamare paas nahi aati. Meta ka pixel batata hai ke ishtihaar se kitne log aaye.')}</p>
    </TextPage>
  );
}
