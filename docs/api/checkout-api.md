# Checkout API

`POST /api/v1/checkout/preview` takes the guest cookie and no request body. It reads the current cart, checks inventory and calculates the price. Save `quote` and `totalCents` from the response for the [order request](order-api.md).

| Status | Meaning                                      |
| ------ | -------------------------------------------- |
| 200    | The returned cart can be reviewed            |
| 400    | The cart is empty                            |
| 404    | No guest cart matches the cookie             |
| 409    | Inventory no longer covers at least one line |

An example stock error follows.

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "iPhone 16: only 1 available. Update your cart to continue.",
    "details": {
      "productId": "2c48dcbc-a64d-436f-8da7-876243ea7311",
      "requested": 2,
      "available": 1
    }
  }
}
```

Refresh the cart, adjust the unavailable line and request a new preview. A preview has no reservation side effects.
