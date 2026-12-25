# Pulse · Mini e-commerce checkout

[![Checkout CI](https://github.com/taiwoak/ecommerce-checkout/actions/workflows/ci.yml/badge.svg)](https://github.com/taiwoak/ecommerce-checkout/actions/workflows/ci.yml)

A guest storefront built with React, TypeScript, Express, Prisma and PostgreSQL. Browse 16 electronics products, save favorites, manage a persistent cart and place an order with contact and shipping details. Reopen the receipt under **Orders** to track progress or cancel before processing begins.

![Pulse catalog with featured headphones and four products](docs/storefront.png)

[Placed receipt](docs/order-placed.png) · [Cancelled receipt](docs/order-cancelled.png) · [Checkout and cancellation diagrams](docs/architecture/sequence-diagrams.md)

## Run locally with Docker

Install Docker with Compose v2.24 or newer. From the extracted ZIP directory or the root of a [repository clone](https://github.com/taiwoak/ecommerce-checkout), run the following command.

```sh
docker compose up --build
```

Open [the storefront](http://localhost:5173) once the web service starts. No account, API key, environment file or local Node installation is required for this path. The first build downloads dependencies. The setup container applies migrations, seeds products and exits successfully. Subsequent starts preserve stock and orders.

| Service                       | Local URL                                                                 |
| ----------------------------- | ------------------------------------------------------------------------- |
| Storefront                    | [localhost:5173](http://localhost:5173)                                   |
| Interactive API documentation | [localhost:3000/api/docs](http://localhost:3000/api/docs/)                |
| OpenAPI 3.1                   | [localhost:3000/api/openapi.json](http://localhost:3000/api/openapi.json) |
| Health check                  | [localhost:3000/api/v1/health](http://localhost:3000/api/v1/health)       |
| PostgreSQL 17                 | `127.0.0.1:55432`                                                         |

Stop the stack with `docker compose down`. This keeps the database volume. Development settings are disposable local defaults. Use fictional contact details for this demonstration.

## Try the checkout

1. Add a product, change its quantity, refresh the page and check that the cart persists.
2. Open checkout. Enter a name, email, street, city, postal code and country. Review the server total and place the order.
3. Reload the confirmation page. The same guest can retrieve the receipt even after the cart clears.
4. For a stock conflict, open separate normal and private browser sessions. Add the last pair of black Beats Studio Buds to each cart and open both checkouts. Place the first order, then the second. The second cart keeps its items and displays a stock conflict.

All prices are USD cents. Shipping is free. This exercise creates orders without taking payment or calculating tax. A guest can cancel a `PLACED` order. An operator can advance it to `PROCESSING` and then `COMPLETED`, or cancel before completion. Cancellation returns inventory once, even if multiple requests arrive together. The receipt keeps the original price snapshots and a timestamped status history.

## Operator demo and monitoring

The standard Docker command supports guest checkout, history, cancellation and retry recovery. For the protected operator workflow and local Prometheus UI, run these additional commands at the root with Node.js 22 installed.

```sh
npm run ops:setup
docker compose --profile monitoring up -d --build
```

1. Use the `OPERATIONS_TOKEN` value generated in `backend/.env.ops` to authorize [Swagger UI](http://localhost:3000/api/docs/). The local keys are excluded from Git and the submission archive.
2. Place an order. Copy its UUID from the receipt URL. Use `PATCH /api/v1/operations/orders/{orderId}/status` with `{"status":"PROCESSING"}`, then `{"status":"COMPLETED"}`. Refresh the receipt or wait for its next poll. The [Postman collections](docs/postman/README.md) also exercise both roles.
3. Visit [Prometheus targets](http://localhost:9090/targets) and [alerts](http://localhost:9090/alerts). See the [operations guide](docs/operations.md) for metrics, request IDs, logs and safe credential handling. Use `docker compose --profile monitoring down` to stop the optional collector with the stack.

The [HTTP guide](docs/api/http.md) explains the validation rules, errors and SQL parameterization. The [second migration](backend/prisma/migrations/202612250002_order_history/migration.sql) backfills status history for existing orders.

## Development with npm

Use Node.js 22.13 or later in the 22.x line, npm and Docker. If the full stack is already running, stop it first to release the API and storefront ports. Run these commands at the repository root.

```sh
docker compose up -d --wait db
npm ci
cp backend/.env.example backend/.env
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

On PowerShell, use `Copy-Item backend/.env.example backend/.env` for the copy step. To use an existing PostgreSQL installation, create `checkout` and `checkout_test`, skip the Compose command and adjust both URLs in `backend/.env`.

The Vite server proxies `/api` to Express. Nginx provides the same behavior in Compose. Keep the browser on one hostname so the guest cookie follows requests.

### Prisma types after a schema change

The backend install hook generates the Prisma client from `backend/prisma/schema.prisma`. After pulling schema changes into an existing checkout, run `npm run db:generate` and `npm run typecheck` from the root. Apply pending database migrations with `npm run db:migrate`. If the editor alone reports a missing relation such as `Order.history`, run **TypeScript: Restart TS Server** from its command palette to reload the generated declarations.

## Tests and verification

Run from the root after npm setup. The test commands use real PostgreSQL for integration coverage.

| Command                    | Coverage                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `npm run lint`             | ESLint                                                                               |
| `npm run typecheck`        | Strict TypeScript in both workspaces                                                 |
| `npm test`                 | Pricing, inventory validation, filtering, quantity and display helpers               |
| `npm run test:integration` | Supertest, stock races, concurrent retries, rollback, guest isolation and validation |
| `npm run build`            | Compile the API and bundle the storefront                                            |
| `npm run test:e2e`         | Desktop checkout, mobile cancellation and lost-response recovery                     |

The integration runner migrates and clears tables in the dedicated `checkout_test` database. It refuses a different database name. Compose creates that database on first initialization. Keep any real data out of the test database.

For browser tests, start the seeded storefront and API using either setup above. In a separate terminal run `npx playwright install --only-shell chromium` once, then `npm run test:e2e`. A successful run consumes one pair of AirPods Pro 2. The [CI workflow](.github/workflows/ci.yml) uses a clean database on Ubuntu.

## Design and API references

| Resource                                                                                                                                 | Contents                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [Architecture guide](docs/architecture.md)                                                                                               | Navigation and module boundaries                                 |
| [High-level architecture](docs/architecture/high-level-architecture.md)                                                                  | Frontend, API and database diagram                               |
| [Sequence diagrams](docs/architecture/sequence-diagrams.md)                                                                              | Guest sessions, checkout, retries, stock races and failure paths |
| [Order lifecycle](docs/architecture/order-statuses.md)                                                                                   | Transitions, authorization and stock restoration                 |
| [Schema design](docs/data-model/schema-design.md)                                                                                        | ER diagram, constraints, indexes and a reconciliation query      |
| [Architecture decisions](docs/architecture/decisions.md) and [tradeoffs](docs/tradeoffs/system-tradeoffs.md)                             | Design rationale and limits                                      |
| [Postman](docs/postman/README.md)                                                                                                        | Importable collection, environment and assertions                |
| [Products](docs/api/product-api.md), [cart](docs/api/cart-api.md), [checkout](docs/api/checkout-api.md), [orders](docs/api/order-api.md) | REST examples                                                    |
| [Image credits](docs/product-images.md)                                                                                                  | Source links for each product                                    |

### Engineering notes

The cart lives in PostgreSQL. The guest cookie holds a random token, and the database stores its digest. A receipt query checks ownership. Favorites stay in the browser.

The API locks each guest cart, checks for a prior submission, then [locks shared product rows](backend/src/modules/inventory/inventory.repository.ts) in a stable order. It recomputes totals from current prices, validates the reviewed quote and writes historical item snapshots. Inventory deduction and cart clearing share [the order transaction](backend/src/modules/orders/orders.service.ts). A failed step rolls back the purchase. A retry with the same payload and key returns the current receipt for that order. The browser saves only a pending key and quote for recovery. After a reload, a guest-scoped lookup can recover a successful order without replaying the purchase.

The [SQL migration](backend/prisma/migrations/202612250001_checkout/migration.sql) adds checks for valid quantities, stock, prices and line totals. [Backend API documentation](backend/src/docs/) uses the request validation schemas. The [Postman walkthrough](docs/postman/README.md) exercises the full flow with a cookie jar.
