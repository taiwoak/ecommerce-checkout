# Postman walkthrough

1. Start the application. Import the [collection](collections/ecommerce-checkout.postman_collection.json) and [local environment](environments/local.postman_environment.json).
2. Select **Ecommerce Checkout Local**. Keep cookies enabled. Use a fresh Postman cookie jar to avoid changing a guest cart you want to keep.
3. Run the collection in order. The cart folder clears the current cart. A full pass creates one demo order and consumes one unit. Use a seeded database with a product that has at least two units.

The product request stores a UUID and price. Preview saves the quote, total and a generated idempotency key. The order folder tests tampering, creates one order, retries it and reads the receipt. The last request checks the now-empty cart.

To repeat a successful order request safely, rerun **Retry identical submission** without regenerating the key. To create a different order, add another item and run preview again.

From the project root, an optional command-line run is available with Newman.

```sh
npx newman@6 run docs/postman/collections/ecommerce-checkout.postman_collection.json -e docs/postman/environments/local.postman_environment.json
```
