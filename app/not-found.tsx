import Link from 'next/link';
import Logo from '@/components/store/Logo';

export default function NotFound() {
  return (
    <main className="on-night grid min-h-dvh place-items-center bg-night px-6 text-center text-white">
      <div>
        <Logo />
        <h1 className="heading mt-8">Ye cheez ab yahan nahi</h1>
        <p className="mt-2 text-white/75">Shayad khatam ho gayi ya link purana hai.</p>
        <Link href="/shop" className="btn-main mt-6">Baqi choorian dekhein</Link>
      </div>
    </main>
  );
}
