# Cart API

Use `http://localhost:3000/api/v1` and retain cookies across requests. The browser and Postman do this automatically. Start with `POST /cart`. A new cart returns `201`, a resumed cart returns `200`. Both issue an HTTP-only `checkout_guest` cookie scoped to `/api`.

| Method | Path                      | Effect                                                       |
| ------ | ------------------------- | ------------------------------------------------------------ |
| GET    | `/cart`                   | Read current items and prices                                |
| POST   | `/cart/items`             | Add the requested number of units to an existing or new line |
| PATCH  | `/cart/items/{productId}` | Replace quantity with the submitted number                   |
| DELETE | `/cart/items/{productId}` | Remove one product                                           |
| DELETE | `/cart/items`             | Clear all lines                                              |

## Add a product

```json
{ "productId": "2c48dcbc-a64d-436f-8da7-876243ea7311", "quantity": 2 }
```

## Set the quantity

```json
{ "quantity": 1 }
```

All edits return the updated cart. Each line contains the product, quantity and line total in cents. The response also includes `subtotalCents`, `totalCents`, `currency` and `quote`. Quantities must be integers from 1 to 99. Missing required fields return `400`. Invalid values such as a quantity of zero return `422`. A missing resource returns `404`. Insufficient stock returns `409`. A successful cart edit leaves inventory unchanged.
