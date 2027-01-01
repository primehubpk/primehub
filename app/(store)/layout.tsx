import AddedBar from '@/components/store/AddedBar';
import AddSheet from '@/components/store/AddSheet';
import AskSheet from '@/components/store/AskSheet';
import BottomNav from '@/components/store/BottomNav';
import ClientStart from '@/components/store/ClientStart';
import DetailsSheet from '@/components/store/DetailsSheet';
import Footer from '@/components/store/Footer';
import Header from '@/components/store/Header';
import PhotoSearchHost from '@/components/store/PhotoSearchHost';
import { StoreProvider } from '@/components/store/StoreContext';
import { plainName } from '@/lib/details';
import { bestMix } from '@/lib/pick';
import { getStore } from '@/lib/store';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { settings, categories, cards } = await getStore();
  // Real names that take turns in the search box; long ones would only be cut off there.
  const names = [...new Set(bestMix(cards, categories, 60).map((card) => plainName(card.title)).filter((name) => name.length < 34))].slice(0, 14);
  return (
    <StoreProvider value={{ whatsapp: settings.whatsapp, delivery: settings.delivery }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">Seedha cheezon par jayein</a>
      <Header announcement={settings.announcement} names={names} />
      <main id="main">{children}</main>
      <Footer settings={settings} categories={categories.filter((category) => category.count > 0).sort((a, b) => b.count - a.count)} />
      <BottomNav />
      <AddSheet />
      <DetailsSheet />
      <AskSheet />
      <AddedBar />
      <PhotoSearchHost />
      <ClientStart />
    </StoreProvider>
  );
}
