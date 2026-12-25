import { createHash } from 'node:crypto';
import { AppError } from '../../errors/AppError.js';

export function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

type Line = {
  quantity: number;
  product: { id: string; priceCents: number; stock: number; active: boolean; name: string };
};
export function calculateCart<T extends Line['product']>(
  version: number,
  lines: { product: T; quantity: number }[],
) {
  const items = lines.map(({ product, quantity }) => ({
    product,
    quantity,
    lineTotalCents: product.priceCents * quantity,
  }));
  const subtotalCents = items.reduce((sum, line) => sum + line.lineTotalCents, 0);
  if (subtotalCents > 2147483647)
    throw new AppError(409, 'CART_LIMIT', 'The order exceeds the checkout limit.');
  // Include the revision so that a cleared and rebuilt cart requires a fresh review.
  const quote = digest([
    version,
    items.map(({ product, quantity }) => [product.id, product.priceCents, quantity]),
  ]);
  return { items, subtotalCents, totalCents: subtotalCents, currency: 'USD', quote };
}

export function checkAvailability({ quantity, product }: Line) {
  const available = product.active ? product.stock : 0;
  if (quantity > available)
    throw new AppError(
      409,
      'INSUFFICIENT_STOCK',
      product.name + ': only ' + available + ' available. Update your cart to continue.',
      { productId: product.id, requested: quantity, available },
    );
}
export function validateCart(cart: { items: Line[] }) {
  if (!cart.items.length)
    throw new AppError(400, 'EMPTY_CART', 'Add a product before checking out.');
  cart.items.forEach(checkAvailability);
}
