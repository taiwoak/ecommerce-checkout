import type { Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma.js';
import { noCart } from '../../errors/AppError.js';
import { publicProduct } from '../products/products.service.js';
import { calculateCart } from '../checkout/pricing.service.js';

export type Tx = Prisma.TransactionClient;
export async function readCart(tx: Tx, id: string) {
  const cart = await tx.cart.findUniqueOrThrow({
    where: { id },
    select: {
      version: true,
      items: {
        orderBy: [{ createdAt: 'asc' }, { productId: 'asc' }],
        select: { quantity: true, product: { select: publicProduct } },
      },
    },
  });
  return calculateCart(cart.version, cart.items);
}

// All reads and mutations of an existing cart share one serialization point.
// Different guests never wait on one another's cart row.
export function withCart<T>(tokenHash: string, work: (tx: Tx, id: string) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    const [cart] = await tx.$queryRaw<{ id: string }[]>`
   SELECT id FROM carts WHERE token_hash = ${tokenHash} FOR UPDATE
 `;
    if (!cart) throw noCart();
    return work(tx, cart.id);
  });
}

export async function clearCart(tx: Tx, cartId: string) {
  await tx.cartItem.deleteMany({ where: { cartId } });
  await tx.cart.update({ where: { id: cartId }, data: { version: { increment: 1 } } });
}
