import { admin } from '@/lib/adminRoute';
import { FormError, saveSetting } from '@/lib/products';
import { refreshStore, settingRows } from '@/lib/store';
import { TextError, withTexts } from '@/lib/texts';

export const runtime = 'nodejs';

/** One line of the site, in one language, from the Edit button. `text: null` brings the old line back. */
export const PUT = admin(async (request) => {
  const { lang, keys, text } = await request.json();
  const [main] = await settingRows(['main'], true);
  if (!main) throw new FormError('Settings nahi khulin. Thori der mein dobara karein.');
  try {
    await saveSetting('main', withTexts(main.payload ?? {}, lang, keys, text));
  } catch (error) {
    throw error instanceof TextError ? new FormError(error.message) : error;
  }
  refreshStore();
});
