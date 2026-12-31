import { NextResponse } from 'next/server';
import { refuseBot } from '@/lib/botAuth';
import { LADIES_SIZES } from '@/lib/sizes';
import { getStore } from '@/lib/store';

export const runtime = 'nodejs';

/** What the upload bot asks for before it posts products. */
export async function GET(request: Request) {
  const refused = refuseBot(request);
  if (refused) return refused;
  try {
    const { categories } = await getStore();
    return NextResponse.json({
      success: true,
      storeName: 'PrimeHubMall',
      categories: categories.map((category) => category.title),
      priceBuckets: [],
      dailyDeals: [],
      standardBangleSizes: [...LADIES_SIZES, 'Free Size'],
    }, { headers: { 'Cache-Control': 'private, max-age=60' } });
  } catch {
    return NextResponse.json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Store metadata could not be loaded.' } }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
