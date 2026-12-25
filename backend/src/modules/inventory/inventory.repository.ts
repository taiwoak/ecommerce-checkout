import type { Tx } from '../cart/cart.repository.js';
import { AppError } from '../../errors/AppError.js';

export async function lockInventory(tx: Tx, cartId: string) {
  // A stable lock order avoids cycles when two carts overlap in reverse order.
  await tx.$queryRaw`
   SELECT p.id FROM products AS p
   JOIN cart_items AS i ON i.product_id = p.id
   WHERE i.cart_id = ${cartId}::uuid
   ORDER BY p.id FOR UPDATE OF p
 `;
}

export async function deductInventory(tx: Tx, cartId: string, expected: number) {
  const changed = await tx.$executeRaw`
   UPDATE products AS p
   SET stock = p.stock - i.quantity, updated_at = CURRENT_TIMESTAMP
   FROM cart_items AS i
   WHERE i.cart_id = ${cartId}::uuid AND i.product_id = p.id
     AND p.active AND p.stock >= i.quantity
 `;
  if (changed !== expected)
    throw new AppError(409, 'INSUFFICIENT_STOCK', 'Stock changed. Review your cart.');
}

// The order row is already locked. Restore purchased quantities, including
// retired SKUs, from the snapshots in the same lock order as checkout.
export async function restoreInventory(tx: Tx, orderId: string) {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM products p
    JOIN order_items i ON i.product_id = p.id
    WHERE i.order_id = ${orderId}::uuid
    ORDER BY p.id FOR UPDATE OF p
  `;
  const changed = await tx.$executeRaw`
    UPDATE products p
    SET stock = p.stock + i.quantity, updated_at = CURRENT_TIMESTAMP
    FROM order_items i
    WHERE i.order_id = ${orderId}::uuid AND i.product_id = p.id
  `;
  if (!locked.length || changed !== locked.length) throw new Error('Incomplete inventory restore');
}
