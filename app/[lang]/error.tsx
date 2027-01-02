'use client';

import { useT } from '@/components/store/Lang';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useT();
  return (
    <div className="wrap grid min-h-[70vh] place-items-center text-center">
      <div>
        <h1 className="heading">{t('Safha nahi khula')}</h1>
        <p className="mt-2 text-muted">{t('Internet ya hamari taraf se masla hai. Aap ka cart mehfooz hai.')}</p>
        <button type="button" onClick={reset} className="btn-main mt-6">{t('Dobara kholein')}</button>
      </div>
    </div>
  );
}
