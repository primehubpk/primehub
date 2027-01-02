import { notFound } from 'next/navigation';
import AddedBar from '@/components/store/AddedBar';
import AskSheet from '@/components/store/AskSheet';
import BottomNav from '@/components/store/BottomNav';
import ClientStart from '@/components/store/ClientStart';
import DetailCard from '@/components/store/DetailCard';
import Footer from '@/components/store/Footer';
import Header from '@/components/store/Header';
import { LangProvider } from '@/components/store/Lang';
import OrderBox from '@/components/store/OrderBox';
import OwnerTools from '@/components/edit/OwnerTools';
import PhotoSearchHost from '@/components/store/PhotoSearchHost';
import SizeGuide from '@/components/store/SizeGuide';
import { StoreProvider } from '@/components/store/StoreContext';
import { searchName } from '@/lib/details';
import { isLang, LANGS } from '@/lib/lang';
import { bookOf, type LangParams, pageT } from '@/lib/lang/server';
import { bestMix } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export default async function StoreLayout({ children, params }: LangParams & { children: React.ReactNode }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await pageT({ params });
  const { settings, categories, cards, texts } = await getStore();
  // Real names that take turns in the search box, shortened so that each is read whole.
  const names = [...new Set(bestMix(cards, categories, 80).map((card) => searchName(card.title)).filter((name) => name.includes(' ')))].slice(0, 16);
  return (
    <LangProvider lang={lang} book={bookOf(lang)} own={texts[lang]}>
    <StoreProvider value={{ whatsapp: settings.whatsapp, delivery: settings.delivery }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">{t('Seedha cheezon par jayein')}</a>
      <Header announcement={settings.announcement} names={names} />
      <main id="main">{children}</main>
      <Footer settings={settings} categories={categories.filter((category) => category.count > 0).sort((a, b) => b.count - a.count)} />
      <BottomNav />
      <OrderBox />
      <DetailCard />
      <AskSheet />
      <SizeGuide />
      <AddedBar />
      <PhotoSearchHost />
      <ClientStart />
      <OwnerTools lines={[settings.announcement, ...categories.map((category) => category.title)]} />
    </StoreProvider>
    </LangProvider>
  );
}
