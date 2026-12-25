import { prisma } from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { withCart, readCart, clearCart } from '../cart/cart.repository.js';
import { digest, validateCart } from '../checkout/pricing.service.js';
import { lockInventory, deductInventory } from '../inventory/inventory.repository.js';
import type { OrderInput } from './orders.schema.js';

// A receipt intentionally excludes guest credentials and shipping details.
export const receipt = {
  id: true,
  orderNumber: true,
  status: true,
  subtotalCents: true,
  totalCents: true,
  currency: true,
  createdAt: true,
  history: {
    orderBy: { occurredAt: 'asc' },
    select: { status: true, actor: true, occurredAt: true },
  },
  items: {
    orderBy: { productId: 'asc' },
    select: {
      productId: true,
      productName: true,
      color: true,
      imageUrl: true,
      quantity: true,
      unitPriceCents: true,
      lineTotalCents: true,
    },
  },
} as const;
export function listOrders(hash: string) {
  return prisma.order.findMany({
    where: { cart: { tokenHash: hash } },
    select: receipt,
    orderBy: { createdAt: 'desc' },
  });
}

// A dropped response may race the original commit. Wait on the same cart lock.
export function recoverOrder(hash: string, idempotencyKey: string) {
  return withCart(hash, async (tx, cartId) => {
    const order = await tx.order.findUnique({
      where: { cartId_idempotencyKey: { cartId, idempotencyKey } },
      select: receipt,
    });
    if (!order)
      throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'No committed order for this attempt.');
    return order;
  });
}
export async function getOrder(hash: string, id: string) {
  const order = await prisma.order.findFirst({
    where: { id, cart: { tokenHash: hash } },
    select: receipt,
  });
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Receipt not found.');
  return order;
}
export function placeOrder(hash: string, idempotencyKey: string, input: OrderInput) {
  const requestHash = digest(input);
  return withCart(hash, async (tx, cartId) => {
    // Look up a previous commit before reading the (now empty) cart on retry.
    const existing = await tx.order.findUnique({
      where: { cartId_idempotencyKey: { cartId, idempotencyKey } },
      select: { ...receipt, requestHash: true },
    });
    if (existing) {
      const { requestHash: original, ...order } = existing;
      if (original !== requestHash)
        throw new AppError(409, 'KEY_REUSED', 'This checkout key was used with different details.');
      return { order, created: false };
    }
    await lockInventory(tx, cartId);
    const cart = await readCart(tx, cartId);
    validateCart(cart);
    if (input.quote !== cart.quote || input.expectedTotalCents !== cart.totalCents)
      throw new AppError(
        409,
        'QUOTE_CHANGED',
        'Your cart or a price changed. Review the updated total before placing your order.',
      );
    const order = await tx.order.create({
      select: receipt,
      data: {
        cartId,
        idempotencyKey,
        requestHash,
        ...input.customer,
        ...input.shippingAddress,
        totalCents: cart.totalCents,
        subtotalCents: cart.subtotalCents,
        history: { create: { status: 'PLACED', actor: 'GUEST' } },
        items: {
          create: cart.items.map(({ product, quantity, lineTotalCents }) => ({
            productId: product.id,
            productName: product.name,
            color: product.color,
            imageUrl: product.imageUrl,
            unitPriceCents: product.priceCents,
            quantity,
            lineTotalCents,
          })),
        },
      },
    });
    await deductInventory(tx, cartId, cart.items.length);
    await clearCart(tx, cartId);
    return { order, created: true };
  });
}
