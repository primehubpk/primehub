import { NextResponse } from 'next/server';
import { isAdmin, newSession, passwordMatches, sameOrigin, sessionCookie } from '@/lib/adminSession';

export const runtime = 'nodejs';

const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: Request) {
  return reply({ signedIn: isAdmin(request) });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Login admin safhe se karein.' }, 403);
  const body = await request.json().catch(() => null);
  if (!(await passwordMatches(typeof body?.password === 'string' ? body.password : ''))) {
    // Slows down anyone who is guessing.
    await new Promise((resolve) => setTimeout(resolve, 900));
    return reply({ error: 'Password ghalat hai.' }, 401);
  }
  const response = reply({ ok: true });
  response.cookies.set(sessionCookie(newSession()));
  return response;
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Logout admin safhe se karein.' }, 403);
  const response = reply({ ok: true });
  response.cookies.set(sessionCookie(''));
  return response;
}
