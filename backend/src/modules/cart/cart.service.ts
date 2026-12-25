import { randomBytes } from 'node:crypto';
import { prisma } from '../../database/prisma.js';
import { AppError, missingProduct, noCart } from '../../errors/AppError.js';
import { checkAvailability, digest, validateCart } from '../checkout/pricing.service.js';
import { withCart, readCart, clearCart } from './cart.repository.js';

export function guestHash(token: unknown) {
  if (typeof token !== 'string' || token.length !== 64) throw noCart();
  return digest(token);
}
export async function openCart(cookie: unknown) {
  if (typeof cookie === 'string' && cookie.length === 64) {
    const existing = await prisma.cart.findUnique({
      where: { tokenHash: digest(cookie) },
      select: { id: true },
    });
    if (existing)
      return { token: cookie, created: false, cart: await withCart(digest(cookie), readCart) };
  }
  const token = randomBytes(32).toString('hex');
  const { id } = await prisma.cart.create({ data: { tokenHash: digest(token) } });
  return { token, created: true, cart: await readCart(prisma, id) };
}
export function getCart(hash: string, preview = false) {
  return withCart(hash, async (tx, id) => {
    const cart = await readCart(tx, id);
    if (preview) validateCart(cart);
    return cart;
  });
}
type Change =
  | { action: 'add' | 'set'; productId: string; quantity: number }
  | { action: 'remove'; productId: string }
  | { action: 'clear' };
export function editCart(hash: string, change: Change) {
  return withCart(hash, async (tx, cartId) => {
    if (change.action === 'clear') {
      await clearCart(tx, cartId);
      return readCart(tx, cartId);
    }
    const { productId } = change;
    const where = { cartId_productId: { cartId, productId } };
    const line = await tx.cartItem.findUnique({ where });
    if (!line && change.action !== 'add')
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Cart item not found.');
    if (change.action === 'remove') await tx.cartItem.delete({ where });
    else {
      const product = await tx.product.findFirst({ where: { id: productId, active: true } });
      if (!product) throw missingProduct();
      const quantity = change.quantity + (change.action === 'add' ? (line?.quantity ?? 0) : 0);
      if (quantity > 99)
        throw new AppError(400, 'QUANTITY_LIMIT', 'Maximum quantity is 99 per product.');
      checkAvailability({ product, quantity });
      await tx.cartItem.upsert({
        where,
        create: { cartId, productId, quantity },
        update: { quantity },
      });
    }
    await tx.cart.update({ where: { id: cartId }, data: { version: { increment: 1 } } });
    return readCart(tx, cartId);
  });
}
