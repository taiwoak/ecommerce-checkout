import type { OrderStatus } from '@prisma/client';
import { prisma } from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { restoreInventory } from '../inventory/inventory.repository.js';
import { receipt } from './orders.service.js';

type Transition =
  | { actor: 'GUEST'; hash: string; status: 'CANCELLED' }
  | { actor: 'OPERATOR'; status: Exclude<OrderStatus, 'PLACED'> };

function permitted(current: OrderStatus, change: Transition) {
  if (change.actor === 'GUEST') return current === 'PLACED';
  if (current === 'PLACED') return change.status === 'PROCESSING' || change.status === 'CANCELLED';
  return (
    current === 'PROCESSING' && (change.status === 'COMPLETED' || change.status === 'CANCELLED')
  );
}

export function transitionOrder(orderId: string, change: Transition) {
  const operator = change.actor === 'OPERATOR';
  const owner = change.actor === 'GUEST' ? change.hash : null;
  return prisma.$transaction(async (tx) => {
    // Serialize every transition on the same order, including admin/guest races.
    const [locked] = await tx.$queryRaw<{ id: string; status: OrderStatus }[]>`
      SELECT o.id, o.status::text AS status
      FROM orders o JOIN carts c ON c.id = o.cart_id
      WHERE o.id = ${orderId}::uuid AND (${operator} OR c.token_hash = ${owner}::text)
      FOR UPDATE OF o
    `;
    if (!locked) throw new AppError(404, 'ORDER_NOT_FOUND', 'Receipt not found.');
    const where = { id: orderId };
    if (locked.status === change.status) {
      const order = await tx.order.findUniqueOrThrow({ where, select: receipt });
      return { order, changed: false };
    }
    if (!permitted(locked.status, change)) {
      throw new AppError(409, 'STATUS_CONFLICT', 'This order can no longer make that transition.', {
        current: locked.status,
        requested: change.status,
      });
    }
    const { status, actor } = change;
    const order = await tx.order.update({
      where,
      select: receipt,
      data: { status, history: { create: { status, actor } } },
    });
    if (status === 'CANCELLED') await restoreInventory(tx, orderId);
    return { order, changed: true };
  });
}
