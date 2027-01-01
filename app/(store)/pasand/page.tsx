import type { Metadata } from 'next';
import Endless from '@/components/store/Endless';
import Liked from '@/components/store/Liked';

export const metadata: Metadata = { title: 'Pasand', robots: { index: false } };

export default function LikedPage() {
  return <><Liked /><Endless /></>;
}
