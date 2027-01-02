import type { Metadata } from 'next';
import Endless from '@/components/store/Endless';
import TrackPage from '@/components/store/TrackPage';

export const metadata: Metadata = { title: 'Order track karein', alternates: { canonical: '/track' } };

export default function Page() {
  return <><TrackPage /><Endless /></>;
}
