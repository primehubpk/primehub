import { feedResponse } from '@/lib/feed';

export const revalidate = 3600;
export const GET = () => feedResponse('tiktok');
