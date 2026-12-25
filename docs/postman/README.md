# Postman walkthrough

## Guest checkout

1. Start the application. Import the [guest collection](collections/ecommerce-checkout.postman_collection.json) and [local environment](environments/local.postman_environment.json).
2. Select **Ecommerce Checkout Local**. Use a fresh Postman cookie jar and leave cookies enabled. Run the collection in order. It clears the current guest cart and needs a seeded product with at least two units.
3. The collection checks malformed and incomplete requests, invalid quantities, stock, pricing, idempotency and receipt recovery. It cancels the order twice and verifies stock returned to its original value.

```sh
npx newman@6 run docs/postman/collections/ecommerce-checkout.postman_collection.json -e docs/postman/environments/local.postman_environment.json
```

## Operator fulfilment

1. Complete [operator setup](../operations.md). Import the [operations collection](collections/operations.postman_collection.json) and select the same local environment.
2. Set the **local** value of `operationsToken` to the value of `OPERATIONS_TOKEN` from `backend/.env.ops`. Do not include the Bearer prefix. Keep this value out of shared environments, exports and Git.
3. Run the collection in order with a fresh cookie jar. It checks protected metrics, rejects skipped steps, exercises operator cancellation during processing, then completes a second order and verifies its timeline. The full operations run consumes one unit.

The checkout preview stores a fresh retry UUID, quote and total. Rerun the retry request with the original key to read the same order. A new purchase needs a populated cart and fresh preview. Stock assertions assume other sessions do not purchase the selected item during the run.
