import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';
import { policy } from '@/lib/lang/policies';
import { type LangParams, pageT } from '@/lib/lang/server';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Terms', alternates: { canonical: '/terms' } };

export default async function Page(props: LangParams) {
  const t = await pageT(props);
  const { settings } = await getStore();
  return <TextPage title={t('Terms')} lines={policy(settings.policies.terms, t.lang)} />;
}
