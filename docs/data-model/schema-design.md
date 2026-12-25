# Schema Design

The [Prisma schema](../../backend/prisma/schema.prisma) defines object mappings. The [migration](../../backend/prisma/migrations/202612250001_checkout/migration.sql) also defines SQL checks and the initial receipt sequence.

```mermaid
erDiagram
  CARTS ||--o{ CART_ITEMS : holds
  PRODUCTS ||--o{ CART_ITEMS : references
  CARTS ||--o{ ORDERS : places
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS ||--|{ ORDER_STATUS_EVENTS : records
  ORDER_STATUS_EVENTS {
    uuid order_id PK,FK
    OrderStatus status PK
    text actor
    timestamptz occurred_at
  }
  PRODUCTS ||--o{ ORDER_ITEMS : identifies
  PRODUCTS {
    uuid id PK
    text sku UK
    text name
    text description
    text color
    text category
    text image_url
    int position
    int price_cents
    int stock
    boolean active
    timestamptz created_at
    timestamptz updated_at
  }
  CARTS {
    uuid id PK
    text token_hash UK
    int version
    timestamptz created_at
    timestamptz updated_at
  }
  CART_ITEMS {
    uuid cart_id PK,FK
    uuid product_id PK,FK
    int quantity
    timestamptz created_at
  }
  ORDERS {
    uuid id PK
    int order_number UK
    uuid cart_id FK
    uuid idempotency_key
    text request_hash
    text name
    text email
    text address_line_1
    text address_line_2
    text city
    text region
    text postal_code
    text country
    OrderStatus status
    int subtotal_cents
    int total_cents
    char currency
    timestamptz created_at
    timestamptz updated_at
  }
  ORDER_ITEMS {
    uuid order_id PK,FK
    uuid product_id PK,FK
    text product_name
    text color
    text image_url
    int unit_price_cents
    int quantity
    int line_total_cents
  }
```

## Products

| Field                              | PostgreSQL type  | Notes                                               |
| ---------------------------------- | ---------------- | --------------------------------------------------- |
| id, sku                            | uuid, text       | Internal identity and stable seed key               |
| name, description, category, color | text             | Each color variant has an independent SKU and stock |
| image_url                          | text             | Path to a bundled PNG served by the storefront      |
| position, active                   | integer, boolean | Featured ordering and catalog visibility            |
| price_cents, stock                 | integer          | Both have nonnegative checks                        |

## Carts and cart items

| Field               | PostgreSQL type | Notes                                                      |
| ------------------- | --------------- | ---------------------------------------------------------- |
| carts.id            | uuid            | Stays the same after checkout                              |
| token_hash          | text            | Unique digest of the cookie, never returned to the browser |
| version             | integer         | Incremented on changes and successful checkout             |
| cart_id, product_id | uuid            | Composite primary key prevents duplicate lines             |
| quantity            | integer         | Between 1 and 99, including both ends                      |

A cart line resolves the current product price when read. Adding a line leaves stock available to other guests. Clearing the cart deletes lines and preserves the cart so that previous receipts and retries still work.

## Orders

| Field                                                              | PostgreSQL type           | Notes                                                                                       |
| ------------------------------------------------------------------ | ------------------------- | ------------------------------------------------------------------------------------------- |
| id, order_number                                                   | uuid, serial              | Receipt lookup and display number starting at 10001. Sequence gaps are valid after rollback |
| cart_id, idempotency_key                                           | uuid                      | Unique together, so each guest has an independent retry namespace                           |
| request_hash                                                       | text                      | Digest of the validated request detects mismatched retries                                  |
| name, email                                                        | text                      | Guest contact snapshot                                                                      |
| address_line_1, address_line_2, city, region, postal_code, country | text                      | Address line 2 and region are optional. Postal code preserves leading zeroes                |
| status                                                             | OrderStatus               | Defaults to PLACED                                                                          |
| subtotal_cents, total_cents, currency                              | integer, integer, char(3) | Nonnegative subtotal, equal total, USD only                                                 |

## Order items

| Field                              | PostgreSQL type | Notes                                                        |
| ---------------------------------- | --------------- | ------------------------------------------------------------ |
| order_id, product_id               | uuid            | Composite primary key                                        |
| product_name, image_url, color     | text            | Product presentation at checkout                             |
| quantity                           | integer         | Between 1 and 99                                             |
| unit_price_cents, line_total_cents | integer         | SQL checks the nonnegative unit price and the multiplication |

## Order status events

The [second migration](../../backend/prisma/migrations/202612250002_order_history/migration.sql) preserves existing receipts and backfills placement timestamps. A previously advanced order also gets an event for its current status. Unknown intermediate transitions are never invented.

| Field            | Type              | Guarantee                                                |
| ---------------- | ----------------- | -------------------------------------------------------- |
| order_id, status | uuid, OrderStatus | Composite primary key permits each status once per order |
| actor            | text              | GUEST, OPERATOR or SYSTEM for backfilled state           |
| occurred_at      | timestamptz       | Database event time using `clock_timestamp()`            |

Cancelling a purchase leaves the price snapshots in place. Reconciliation includes cancelled orders because their original totals remain historically accurate.

## Indexes and consistency

The line primary keys support owner lookups by their leftmost column. Separate product indexes support reverse lookups. The unique retry index supports a lookup by cart and key. A full scan over 16 products is cheap, so search and category filtering stay in the browser.

The service sums order lines inside the transaction. The following reconciliation query should return zero rows.

```sql
SELECT o.order_number, o.subtotal_cents, SUM(i.line_total_cents) AS computed
FROM orders AS o
LEFT JOIN order_items AS i ON i.order_id = o.id
GROUP BY o.id
HAVING o.subtotal_cents IS DISTINCT FROM SUM(i.line_total_cents);
```

All timestamps use `timestamptz`. Deleting a cart cascades to its cart lines, and orders restrict deletion of their owning cart. Product references restrict hard deletes, so inactive products can be retired without breaking order history.
