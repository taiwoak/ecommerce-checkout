# Order API

## Create an order

Send `POST /api/v1/orders` with the cart cookie, `Content-Type: application/json` and a fresh UUID in `Idempotency-Key`. Replace the example quote and expected total with the preview values.

```json
{
  "customer": { "name": "Alex Example", "email": "alex@example.com" },
  "shippingAddress": {
    "addressLine1": "42 Example St",
    "city": "Tbilisi",
    "postalCode": "0100",
    "country": "Georgia"
  },
  "quote": "<64-character quote from the preview>",
  "expectedTotalCents": 34999
}
```

Optional shipping fields are `addressLine2` and `region`. Postal codes are strings.

| Response | Meaning                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------ |
| 201      | The transaction committed. The receipt includes the UUID, display number, status, timestamps, snapshots and totals |
| 200      | Retry of an existing checkout                                                                                      |
| 400      | Invalid request, key or empty cart                                                                                 |
| 404      | Missing guest cart                                                                                                 |
| 409      | Insufficient stock, stale quote or a key reused for a different payload                                            |

After a lost response, retry with the same key and identical payload. After changing the cart or checkout details, review the order again and generate a new key.

## Read a receipt

`GET /api/v1/orders/{orderId}` requires the same guest cookie. Unknown orders and orders belonging to another cart are indistinguishable to the caller. Both return `404`. The API exposes no global list of orders.
