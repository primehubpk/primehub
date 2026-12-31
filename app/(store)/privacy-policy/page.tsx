import type { Metadata } from 'next';
import TextPage from '@/components/store/TextPage';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Privacy', alternates: { canonical: '/privacy-policy' } };

export default async function Page() {
  const { settings } = await getStore();
  return (
    <TextPage title="Privacy" text={settings.policies.privacy}>
      <p className="mt-4 text-ink/85">Photo se dhoondne wali photo aap ke phone par hi rehti hai, hamare paas nahi aati. Meta aur TikTok ke pixels batate hain ke ishtihaar se kitne log aaye.</p>
    </TextPage>
  );
}
