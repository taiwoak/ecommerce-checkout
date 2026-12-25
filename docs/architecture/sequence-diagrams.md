# Sequence Diagrams

## Startup and repeatable seeding

```mermaid
sequenceDiagram
  participant Compose
  participant DB as PostgreSQL
  participant Setup
  participant API
  participant Web
  Compose->>DB: Start and wait for readiness
  Compose->>Setup: Run setup job
  Setup->>DB: Apply pending migrations
  Setup->>DB: Upsert products by SKU, keep existing stock
  Setup-->>Compose: Exit successfully
  Compose->>API: Start Express
  API->>DB: SELECT 1
  API-->>Compose: Healthy
  Compose->>Web: Start Nginx
```

## Browse and establish a guest cart

```mermaid
sequenceDiagram
  actor Guest
  participant Web as React
  participant API
  participant DB as PostgreSQL
  Guest->>Web: Open storefront
  par Catalog
    Web->>API: GET /products
    API->>DB: Select active products by position
    DB-->>API: Prices, stock, local image paths
    API-->>Web: 200 Product list
  and Session
    Web->>API: POST /cart with cookie when available
    API->>DB: Look up hash of opaque cookie
    alt Known guest
      API->>DB: Lock cart, read items and live products
      API-->>Web: 200 Current cart, refresh cookie
    else Missing or unknown cookie
      API->>API: Generate random guest token
      API->>DB: Insert cart with token hash
      API-->>Web: 201 Empty cart and HttpOnly cookie
    end
  end
  Guest->>Web: Search, sort, filter or save a product
  Web-->>Guest: Render matching catalog locally
```

## Add, update, remove or clear

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant Cart
  participant DB as PostgreSQL
  Client->>API: POST, PATCH or DELETE /cart/items
  API->>API: Validate parameters and quantity where required
  alt Invalid input
    API-->>Client: 400 INVALID_INPUT
  else Valid input
    API->>Cart: Identify guest from cookie
    Cart->>DB: BEGIN and lock cart FOR UPDATE
    alt Add or set quantity
      Cart->>DB: Read line and active product
      Cart->>Cart: Add to existing or replace quantity
      alt Missing product or insufficient stock
        Cart->>DB: ROLLBACK
        Cart-->>API: Missing resource or stock conflict
        API-->>Client: 404 or 409
      else Available
        Cart->>DB: Upsert line and increment revision
      end
    else Remove or clear
      Cart->>DB: Delete one or all lines and increment revision
    end
    opt Successful change
      Cart->>DB: Read updated cart and COMMIT
      Cart-->>API: Lines and totals
      API-->>Client: 200 Updated cart
    end
  end
```

## Checkout preview

```mermaid
sequenceDiagram
  participant Web
  participant API
  participant Pricing
  participant DB as PostgreSQL
  Web->>API: POST /checkout/preview
  API->>DB: Lock guest cart and read current products
  API->>Pricing: Calculate cents, validate availability
  alt Empty or unavailable
    Pricing-->>API: Validation error
    API-->>Web: 400 empty or 409 stock conflict
  else Ready
    Pricing-->>API: Lines, quote and total
    API-->>Web: 200 Review order
  end
  Note over Web,DB: No inventory reservation. Locks end before the guest fills out the form.
```

## Backend checkout sequence

```mermaid
sequenceDiagram
  actor Guest
  participant Web
  participant API
  participant Orders
  participant DB as PostgreSQL
  Guest->>Web: Submit contact and shipping information
  Web->>API: POST /orders with quote, expected total and retry key
  API->>API: Validate body, key and cookie
  API->>Orders: Place order
  Orders->>DB: BEGIN and lock guest cart
  Orders->>DB: Find previous order for guest and key
  DB-->>Orders: New attempt
  Orders->>DB: Lock product rows by ascending UUID
  Orders->>DB: Read cart lines with locked prices and stock
  Orders->>Orders: Recompute quote and verify availability
  Orders->>DB: Insert order and immutable item snapshots
  Orders->>DB: UPDATE products FROM cart_items
  Orders->>Orders: Verify affected row count
  Orders->>DB: Delete cart items and increment revision
  Orders->>DB: COMMIT
  Orders-->>API: Receipt
  API-->>Web: 201 Created
  Web->>Web: Refresh cart and catalog
  Web-->>Guest: Order confirmation
```

## Changed price, quantity or stock

```mermaid
sequenceDiagram
  participant Guest
  participant API
  participant DB as PostgreSQL
  Guest->>API: Submit a previously reviewed quote
  API->>DB: Lock cart and products, read current values
  alt Stock no longer available
    API->>DB: ROLLBACK
    API-->>Guest: 409 INSUFFICIENT_STOCK
  else Cart revision or price changed
    API->>DB: ROLLBACK
    API-->>Guest: 409 QUOTE_CHANGED
  end
  Guest->>API: Refresh cart, adjust and review again
  API-->>Guest: Updated lines, prices and availability
```

## Concurrent purchases of the last unit

```mermaid
sequenceDiagram
  participant A as Order A
  participant DB as PostgreSQL
  participant B as Order B
  A->>DB: Lock guest cart A
  B->>DB: Lock guest cart B
  A->>DB: SELECT product FOR UPDATE
  B->>DB: Request same product lock
  Note over DB,B: B waits for A
  DB-->>A: One unit available
  A->>DB: Save snapshots, deduct one, clear A, COMMIT
  DB-->>B: Lock acquired
  B->>DB: Read current inventory
  DB-->>B: Zero available
  B->>DB: ROLLBACK, keep B's cart
  Note over A,B: A receives 201 and B receives 409
```

## Duplicate submission and lost response

```mermaid
sequenceDiagram
  participant Web
  participant API
  participant DB as PostgreSQL
  Web->>API: Place order with key K
  API->>DB: Lock cart, persist key K and request hash, COMMIT
  API--xWeb: Connection interrupted
  Web->>API: Retry with key K and same guest cookie
  API->>DB: Lock cart and look up key before reading items
  DB-->>API: Prior order and request hash
  alt Same normalized payload
    API-->>Web: 200 Original receipt
  else Different payload
    API-->>Web: 409 KEY_REUSED
  end
  Note over API,DB: No second inventory deduction
```

## Failure after inserting the order

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant DB as PostgreSQL
  Client->>API: Submit valid order
  API->>DB: BEGIN, lock and validate
  API->>DB: Insert order and items
  API->>DB: Deduct inventory
  DB-->>API: Constraint failure
  API->>DB: ROLLBACK
  API-->>Client: 500, safe to retry with same key
  Note over Client,DB: No order persists. Stock and cart stay intact.
```

## Receipt access

```mermaid
sequenceDiagram
  participant Browser
  participant API
  participant DB as PostgreSQL
  Browser->>API: GET /orders/{orderId} with guest cookie
  API->>DB: Match order UUID and owning cart token hash
  alt Owned receipt
    DB-->>API: Snapshots and totals
    API-->>Browser: 200 Receipt
  else Unknown order or different guest
    API-->>Browser: 404
  end
```

The [integration tests](../../backend/tests/integration/checkout.test.ts) exercise the database paths. See [order statuses](order-statuses.md) for the lifecycle.
