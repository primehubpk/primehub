import type { Metadata } from 'next';
import NotificationSettings from '@/components/store/NotificationSettings';

export const metadata: Metadata = { title: 'Notifications', robots: { index: false } };

export default function Page() {
  return <NotificationSettings />;
}
