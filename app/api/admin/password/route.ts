import { admin } from '@/lib/adminRoute';
import { passwordMatches, setPassword } from '@/lib/adminSession';
import { FormError } from '@/lib/products';

export const runtime = 'nodejs';

export const POST = admin(async (request) => {
  const { current = '', next = '' } = await request.json();
  if (String(next).length < 8 || String(next).length > 72) throw new FormError('Naya password kam az kam 8 huroof ka rakhein.');
  if (!(await passwordMatches(String(current)))) throw new FormError('Purana password ghalat hai.');
  await setPassword(String(next));
});
