import 'server-only';
import { deliveryFor } from './delivery';
import { freshProducts } from './store';
import type { CartLine, Option, Product } from './types';

export class OrderError extends Error {
  readonly line?: { id: string; color: string; size: string };
  constructor(message: string, line?: OrderError['line']) {
    super(message);
    this.line = line;
  }
}

export type PricedLine = {
  productId: string;
  title: string;
  category: string;
  price: number;
  originalPrice: number;
  quantity: number;
  image: string;
  variant: { color: string; size: string } | null;
};

const MAX_LINES = 50;
const MAX_QTY = 50;

export function readLines(value: unknown): CartLine[] {
  if (!Array.isArray(value) || !value.length) throw new OrderError('Cart khali hai.');
  if (value.length > MAX_LINES) throw new OrderError(`Ek order mein ${MAX_LINES} se zyada qism ki cheezein nahi ho saktin.`);
  return value.map((item) => ({
    id: String(item?.id ?? '').trim().slice(0, 160),
    color: String(item?.color ?? '').trim(),
    size: String(item?.size ?? '').trim(),
    qty: Math.min(MAX_QTY, Math.max(1, Math.floor(Number(item?.qty) || 1))),
  }));
}

/**
 * The exact colour and size, or nothing. The old site quietly took the first row when it
 * could not match, so a customer asking for 2.8 could be sent another size.
 */
export function exactOption(product: Product, line: Pick<CartLine, 'color' | 'size'>): Option | null {
  if (!product.options.length) return null;
  const found = product.options.find((option) => option.color === line.color && option.size === line.size);
  if (!found) throw new OrderError(`${product.title}: ye size ab available nahi. Doosra size chunein.`);
  return found;
}

export async function priceOrder(lines: CartLine[], pickup = false) {
  const { products, settings } = await freshProducts([...new Set(lines.map((line) => line.id))]);
  const wanted = new Map<string, number>();
  const items = lines.map((line): PricedLine => {
    const where = { id: line.id, color: line.color, size: line.size };
    const product = products.get(line.id);
    if (!product) throw new OrderError('Aik cheez ab dastiyab nahi. Usay cart se nikal dein.', where);
    let option: Option | null;
    try {
      option = exactOption(product, line);
    } catch (error) {
      throw new OrderError((error as Error).message, where);
    }
    const key = `${line.id}|${line.color}|${line.size}`;
    const total = (wanted.get(key) ?? 0) + line.qty;
    wanted.set(key, total);
    const stock = option?.stock ?? product.stock;
    if (stock < total) {
      throw new OrderError(stock > 0 ? `${product.title}: sirf ${stock} baqi hain.` : `${product.title}: khatam ho gayi hai.`, where);
    }
    const price = option?.price ?? product.price;
    if (!(price > 0)) throw new OrderError(`${product.title}: is waqt order nahi ho sakti.`, where);
    return {
      productId: product.id,
      title: product.title,
      category: product.category,
      price,
      originalPrice: product.was || price,
      quantity: line.qty,
      image: option?.photo || product.photo,
      variant: option ? { color: option.color, size: option.size } : null,
    };
  });
  const pieces = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const delivery = pickup ? { charge: 0, free: true, left: 0 } : deliveryFor(pieces, settings.delivery);
  return { items, pieces, subtotal, delivery, total: subtotal + delivery.charge, settings };
}
