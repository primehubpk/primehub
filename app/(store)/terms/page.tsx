import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Terms', alternates: { canonical: '/terms' } };

export default async function Page() {
  const { settings } = await getStore();
  return <TextPage title="Terms" text={settings.policies.terms} />;
}
