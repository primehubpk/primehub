import AddedBar from '@/components/store/AddedBar';
import AskSheet from '@/components/store/AskSheet';
import BottomNav from '@/components/store/BottomNav';
import ClientStart from '@/components/store/ClientStart';
import Footer from '@/components/store/Footer';
import Header from '@/components/store/Header';
import LargePhoto from '@/components/store/LargePhoto';
import OrderBox from '@/components/store/OrderBox';
import PhotoSearchHost from '@/components/store/PhotoSearchHost';
import { StoreProvider } from '@/components/store/StoreContext';
import { searchName } from '@/lib/details';
import { bestMix } from '@/lib/pick';
import { getStore } from '@/lib/store';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { settings, categories, cards } = await getStore();
  // Real names that take turns in the search box, shortened so that each is read whole.
  const names = [...new Set(bestMix(cards, categories, 80).map((card) => searchName(card.title)).filter((name) => name.includes(' ')))].slice(0, 16);
  return (
    <StoreProvider value={{ whatsapp: settings.whatsapp, delivery: settings.delivery }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">Seedha cheezon par jayein</a>
      <Header announcement={settings.announcement} names={names} />
      <main id="main">{children}</main>
      <Footer settings={settings} categories={categories.filter((category) => category.count > 0).sort((a, b) => b.count - a.count)} />
      <BottomNav />
      <LargePhoto />
      <OrderBox />
      <AskSheet />
      <AddedBar />
      <PhotoSearchHost />
      <ClientStart />
    </StoreProvider>
  );
}
