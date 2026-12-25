# Architecture Decisions

## One database-backed guest cart

The browser holds a random, HTTP-only cookie for 30 days. The server stores a digest and sends cart contents only to the holder. No identity or account setup is necessary. TanStack Query caches the last server response. Local storage contains saved SKUs only.

## PostgreSQL locking

Every cart mutation first locks the cart row. This serializes additions, quantity changes and checkout for a single guest. A checkout then acquires product locks in ascending UUID order using parameterized SQL inside a Prisma transaction.

```sql
SELECT p.id
FROM products p
JOIN cart_items i ON i.product_id = p.id
WHERE i.cart_id = $1::uuid
ORDER BY p.id
FOR UPDATE OF p;
```

PostgreSQL's default READ COMMITTED isolation gives the next query a fresh view after any lock wait. The service reads locked product prices and stock, persists snapshots, then deducts all lines in a single guarded `UPDATE ... FROM`. A mismatch in the affected count throws and rolls back the order. No database lock spans a user interaction.

## Confirmation and idempotency

The preview is a digest of cart revision and ordered product IDs, prices and quantities. The guest submits the quote and expected total as review guards. The server independently computes both, checks stock again and writes its own amounts. A catalog price edit or a concurrent cart update requires another review.

For each submission the browser generates a UUID. A retry with the same guest, key and normalized request returns the existing receipt before the service inspects the empty cart. A different payload with that key receives a conflict. The unique database index backs this up.

## REST and documentation

Express handlers validate inputs with Zod. Swagger reuses those schemas. A new developer can trace the workflow in [Postman](../postman/README.md), then inspect the actual [inventory SQL](../../backend/src/modules/inventory/inventory.repository.ts) and [transaction coordinator](../../backend/src/modules/orders/orders.service.ts).

## Money

Amounts use integer USD cents. A quote exceeding the PostgreSQL integer range is rejected. Free shipping and no tax keep the subtotal equal to the total. Shipping fees, tax or other currencies would require revisiting the SQL check and quote contents together.
