# System Tradeoffs

## Guest identity

The cookie links a browser to its cart and receipts. Clearing the cookie loses access. Cross-device recovery would require an account or a separate verification flow. The current demo has no guest data retention job. A deployed version needs a policy for abandoned carts and customer information.

## Availability

Putting a product in a cart leaves inventory unchanged. Another shopper may buy the last unit first. Preview and checkout both check stock. A conflict keeps the losing cart intact. Reserving inventory would add expiration, reconciliation and fairness decisions.

## Synchronous checkout

One PostgreSQL transaction covers the required writes. Redis and a worker would add infrastructure without a separate background task. If confirmation email becomes a requirement, a transactional outbox can record the event in the same commit.

## Demo scope

The app creates orders without charging a card, calculating tax or booking deliveries. Only PLACED is written. The [status diagram](../architecture/order-statuses.md) separates that transition from future operations. Search and filtering operate on the full seeded catalog. A larger catalog would need pagination and server-side filters.

## Operations

Compose binds services to loopback. Its sample connection settings are for an isolated local demo. Hosted use needs new credentials, HTTPS with secure cookies, request throttling, backups, retention rules and a review of product image rights. The retry key lives on the checkout page. Reloading before a lost response is recovered discards that key. An empty committed cart still prevents a second purchase of the same submitted lines.
