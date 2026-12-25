# Architecture guide

Pulse is a small guest checkout with a React storefront, one Express application and one PostgreSQL database. The checkout boundary is the database commit. A successful response means the receipt exists, inventory was deducted, and the cart is empty.

## Design

| Document                                                           | What to look for                                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| [High-level architecture](architecture/high-level-architecture.md) | Deployment, trust boundaries and module ownership                                                             |
| [Sequence diagrams](architecture/sequence-diagrams.md)             | Startup, browsing, guest sessions, cart edits, checkout, concurrent purchases, retries, rollback and receipts |
| [Order statuses](architecture/order-statuses.md)                   | Guest cancellation, operator fulfilment and terminal states                                                   |
| [Schema design](data-model/schema-design.md)                       | ER diagram, keys, constraints, data types and query paths                                                     |
| [Architecture decisions](architecture/decisions.md)                | Why the cart, quote and transaction are designed this way                                                     |
| [System tradeoffs](tradeoffs/system-tradeoffs.md)                  | Scope and operational limits                                                                                  |

## Operations

The [monitoring guide](operations.md) covers local operator credentials, readiness checks, request logs, metrics and alerts. The [API conventions](api/http.md) explain HTTP responses and how queries bind untrusted data.

## API walkthrough

Start with the [product catalog](api/product-api.md), [create a guest cart](api/cart-api.md), [preview checkout](api/checkout-api.md), then [place an order](api/order-api.md). The [Postman collection](postman/README.md) automates this walkthrough. The backend owns the [OpenAPI definition](../backend/src/docs/openapi.ts) and [Swagger UI](../backend/src/docs/swagger.ts).
