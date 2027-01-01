import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SeenRow } from '@/components/store/CardRow';
import CategoryTags from '@/components/store/CategoryTags';
import { Wall } from '@/components/store/ProductCard';
import ProductView from '@/components/store/ProductView';
import Reviews from '@/components/store/Reviews';
import { inCategory, toCard } from '@/lib/catalog';
import { SITE_URL } from '@/lib/site';
import { getProduct, getStore } from '@/lib/store';
import { rupees, slugify } from '@/lib/text';

type Props = { params: Promise<{ id: string }> };

export const revalidate = 86400;
export const generateStaticParams = () => [];

const load = async (params: Props['params']) => getProduct(decodeURIComponent((await params).id).trim());
const path = (id: string) => `/product/${encodeURIComponent(id)}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await load(params);
  if (!product) return {};
  const sizes = product.sizes.length ? ` Size ${product.sizes.join(', ')}.` : '';
  const description = `${product.title}, ${rupees(product.price)}.${sizes} Poore Pakistan mein cash on delivery.`;
  return {
    title: product.title,
    description,
    alternates: { canonical: path(product.id) },
    openGraph: { title: product.title, description, images: product.photos.slice(0, 4).map((photo) => photo.url), url: path(product.id) },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await load(params);
  if (!product) notFound();
  const { cards, categories } = await getStore();
  const category = categories.find((item) => item.slug === slugify(product.category));
  const same = cards.filter((card) => card.stock > 0 && inCategory(card, slugify(product.category)));
  const here = same.findIndex((card) => card.id === product.id);
  const near = same
    .filter((card) => card.id !== product.id)
    .sort((a, b) => Math.abs(a.price - product.price) - Math.abs(b.price - product.price))
    .slice(0, 18);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: product.photos.map((photo) => photo.url),
    description: product.description || product.title,
    sku: product.id,
    category: product.category,
    offers: {
      '@type': 'Offer',
      url: SITE_URL + path(product.id),
      priceCurrency: 'PKR',
      price: product.price,
      itemCondition: 'https://schema.org/NewCondition',
      availability: `https://schema.org/${product.stock > 0 ? 'InStock' : 'OutOfStock'}`,
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <CategoryTags categories={categories} current={category?.slug} className="pt-3" />
      <ProductView key={product.id} product={product} card={toCard(product)} like={near.slice(0, 10)} before={same[here - 1]?.id ?? ''} after={same[here + 1]?.id ?? ''} />
      <Reviews productId={product.id} />
      {near.length > 10 && (
        <section aria-labelledby="near" className="wrap mt-14 md:mt-20">
          <h2 id="near" className="heading">Isi tarah ke aur design</h2>
          <div className="mt-5"><Wall cards={near.slice(10)} /></div>
        </section>
      )}
      <SeenRow except={product.id} />
    </>
  );
}
