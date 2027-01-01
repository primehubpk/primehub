import Link from 'next/link';
import Photo from './Photo';
import { shortName } from '@/lib/pick';
import type { Cover } from '@/lib/pick';

const GROUNDS = ['bg-gulabi-wash', 'bg-mor-wash', 'bg-[#FBEFD9]', 'bg-[#EDE8F3]'];

/** White card over the lower edge of the rod: every kind as a round picture with its name. Photos inside stay whole. */
export default function CategoryCircles({ covers }: { covers: Cover[] }) {
  return (
    <nav aria-label="Har qism ki tasveer" className="relative z-10 mx-3 -mt-4 rounded-[26px] bg-white shadow-[0_14px_40px_-18px_rgba(90,40,25,.35)] ring-1 ring-line md:mx-auto md:max-w-[1216px]">
      <ul className="no-bar flex snap-x gap-1 overflow-x-auto px-3 py-4 [scroll-padding:12px] md:gap-1 md:py-6 [&>li:first-child]:ml-auto [&>li:last-child]:mr-auto">
        {covers.map(({ category, cutouts, photos }, index) => (
          <li key={category.slug} className="w-[82px] shrink-0 snap-start md:w-[80px]">
            <Link href={`/category/${category.slug}`} className="group block text-center">
              <span className={`mx-auto grid size-[68px] place-items-center rounded-full md:size-[72px] ${GROUNDS[index % GROUNDS.length]}`}>
                {cutouts[0]
                  // eslint-disable-next-line @next/next/no-img-element -- ready-made small webp
                  ? <img src={`/rod/${cutouts[0]}-front.webp`} alt="" loading="lazy" draggable={false} className="h-[50px] w-[52px] object-contain transition-transform duration-300 group-hover:scale-110 md:h-[54px] md:w-[56px]" />
                  : <span className="fit size-[48px] md:size-[50px]"><Photo src={photos[0]?.photo ?? ''} alt="" ratio={photos[0]?.ratio} className="rounded-lg !bg-transparent" /></span>}
              </span>
              <span className="mt-2 block text-[.82rem] font-semibold leading-tight">{shortName(category)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
