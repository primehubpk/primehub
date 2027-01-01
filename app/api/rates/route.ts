import { NextResponse } from 'next/server';

export const revalidate = 86400;

const WANTED = ['aed', 'sar', 'gbp', 'usd', 'cad', 'aud'];
const SOURCES = [
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/pkr.min.json',
  'https://latest.currency-api.pages.dev/v1/currencies/pkr.min.json',
];

/** What one rupee is worth abroad, refreshed once a day from a free public list. */
export async function GET() {
  for (const source of SOURCES) {
    try {
      const response = await fetch(source, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
      if (!response.ok) continue;
      const data = (await response.json()) as { pkr?: Record<string, number> };
      const rates = Object.fromEntries(WANTED.flatMap((code) => { const rate = Number(data.pkr?.[code]); return rate > 0 ? [[code.toUpperCase(), rate]] : []; }));
      if (Object.keys(rates).length) return NextResponse.json(rates, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } });
    } catch { /* the next list, or none */ }
  }
  return NextResponse.json({ error: 'No rates' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
