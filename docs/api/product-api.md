# Product API

Base URL `http://localhost:3000/api/v1`.

| Method | Path                    | Response                                                         |
| ------ | ----------------------- | ---------------------------------------------------------------- |
| GET    | `/health`               | `200` after a database query                                     |
| GET    | `/products`             | `200` with active products, including sold-out items             |
| GET    | `/products/{productId}` | `200` with one product or `404` for unknown or inactive products |

```json
{
  "id": "2c48dcbc-a64d-436f-8da7-876243ea7311",
  "sku": "MQTP3",
  "name": "Beats Studio Pro",
  "category": "Audio",
  "color": "Black",
  "description": "Immersive spatial audio and adaptive noise cancellation in a foldable over-ear design.",
  "stock": 16,
  "priceCents": 34999,
  "imageUrl": "/images/products/MQTP3.png",
  "active": true
}
```

IDs are generated on insert. Use a product UUID from the list when [adding to the cart](cart-api.md). Image paths resolve against the web origin on port 5173.
