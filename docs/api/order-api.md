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
| 400      | Missing fields, malformed JSON or invalid key                                                                      |
| 422      | Invalid field value or empty cart                                                                                  |
| 404      | Missing guest cart                                                                                                 |
| 409      | Insufficient stock, stale quote or a key reused for a different payload                                            |

After a lost response, retry with the same key and identical payload. After changing the cart or checkout details, review the order again and generate a new key.

## Read a receipt

`GET /api/v1/orders/{orderId}` requires the same guest cookie. Unknown orders and orders belonging to another cart are indistinguishable to the caller. Both return `404`. The API exposes no global list of orders.

## History and persistent recovery

`GET /api/v1/orders` lists receipts for the current guest, newest first. Each includes `history` with a status, actor and timestamp. Contact details, the shipping address, retry keys and credential digests are excluded.

`GET /api/v1/orders/recovery` requires the guest cookie and the original UUID in the `Idempotency-Key` header. A lookup never creates a purchase. It returns `200` for an existing order and `404` when no committed order matches. A retry of the original POST after cancellation also returns the current cancelled receipt and leaves inventory unchanged.

## Cancel as a guest

Send `POST /api/v1/orders/{orderId}/cancel` with the original guest cookie and no body. The owner may cancel a `PLACED` order. A first cancellation and any repeat return `200`. Other guests get `404`. Processing and completed orders return `409`.

## Advance or cancel as an operator

Send `PATCH /api/v1/operations/orders/{orderId}/status` with `Authorization: Bearer <operations token>` and a JSON body.

```json
{ "status": "PROCESSING" }
```

The accepted targets are `PROCESSING`, `COMPLETED` and `CANCELLED`. The [transition table](../architecture/order-statuses.md) shows the legal starting states. A repeat of the same target returns the existing receipt. Conflicts return `409`. Missing credentials return `401` and a metrics-only token gets `403`. See [operator setup](../operations.md) and [error conventions](http.md).
