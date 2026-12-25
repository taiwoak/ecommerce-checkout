import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { it, expect, afterAll, beforeEach } from 'vitest';
import { app } from '../../src/app.js';
import { prisma as db } from '../../src/database/prisma.js';
import { products } from '../../prisma/seeds/products.js';

const api = '/api/v1';
const customer = { name: 'Alex Example', email: 'alex@example.com' };
const shippingAddress = {
  addressLine1: '42 Example St',
  city: 'Tbilisi',
  country: 'Georgia',
  postalCode: '0100',
};
let productId: string;
beforeEach(async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== '/checkout_test')
    throw Error('Test database required');
  await db.order.deleteMany();
  await db.cart.deleteMany();
  await db.product.deleteMany();
  productId = (
    await db.product.create({ data: { ...products[0]!, position: 0, stock: 2, priceCents: 2999 } })
  ).id;
});
afterAll(() => db.$disconnect());

async function guest() {
  const client = request.agent(app);
  await client.post(api + '/cart').expect(201);
  return client;
}
async function checkout(quantity = 1) {
  const client = await guest();
  await client
    .post(api + '/cart/items')
    .send({ productId, quantity })
    .expect(200);
  return review(client);
}

async function review(client: Awaited<ReturnType<typeof guest>>) {
  const { body } = await client.post(api + '/checkout/preview').expect(200);
  const input = {
    customer,
    shippingAddress,
    quote: body.quote,
    expectedTotalCents: body.totalCents,
  };
  const key = randomUUID();
  const place = (data = input) =>
    client
      .post(api + '/orders')
      .set('Idempotency-Key', key)
      .send(data);
  return { client, place, input };
}

it('rejects an old review after a cart edit even if the total returns to its prior value', async () => {
  const { client, place } = await checkout();
  for (const quantity of [2, 1]) {
    await client
      .patch(api + '/cart/items/' + productId)
      .send({ quantity })
      .expect(200);
  }
  const response = await place().expect(409);
  expect(response.body.error.code).toBe('QUOTE_CHANGED');
  expect(await db.order.count()).toBe(0);
});

it('locks overlapping carts in a stable order and sells a complete basket or nothing', async () => {
  const other = await db.product.create({
    data: { ...products[1]!, position: 1, stock: 1, priceCents: 1000 },
  });
  async function prepare(ids: string[]) {
    const client = await guest();
    for (const id of ids) {
      await client
        .post(api + '/cart/items')
        .send({ productId: id, quantity: 1 })
        .expect(200);
    }
    return review(client);
  }
  const [a, b] = await Promise.all([
    prepare([productId, other.id]),
    prepare([other.id, productId]),
  ]);
  const results = await Promise.all([a.place(), b.place()]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(results.find((r) => r.status === 201)?.body.totalCents).toBe(3999);
  expect(await db.orderItem.count()).toBe(2);
  expect(await db.cartItem.count()).toBe(2);
  const stock = await db.product.findMany({
    orderBy: { position: 'asc' },
    select: { stock: true },
  });
  expect(stock).toEqual([{ stock: 1 }, { stock: 0 }]);
});
it('publishes the contract and serves only active products', async () => {
  const spec = await request(app).get('/api/openapi.json').expect(200);
  expect(spec.body.paths['/orders'].post.parameters[0].name).toEqual('Idempotency-Key');
  await request(app).get('/api/docs/').expect(200);
  const { body } = await request(app)
    .get(api + '/products')
    .expect(200);
  expect(body[0].id).toBe(productId);
  await db.product.update({ where: { id: productId }, data: { active: false } });
  await request(app)
    .get(api + '/products/' + productId)
    .expect(404);
  await request(app)
    .get(api + '/products')
    .expect(200, []);
});
it('persists cart edits, merges adds, isolates guests and supports both deletes', async () => {
  const a = await guest(),
    b = await guest();
  await Promise.all(
    [1, 2].map(() =>
      a
        .post(api + '/cart/items')
        .send({ quantity: 1, productId })
        .expect(200),
    ),
  );
  expect((await a.post(api + '/cart').expect(200)).body.items[0].quantity).toBe(2);
  expect((await b.get(api + '/cart')).body.items).toEqual([]);
  await a
    .patch(api + '/cart/items/' + productId)
    .send({ quantity: 1 })
    .expect(200);
  expect((await a.get(api + '/cart')).body.totalCents).toBe(2999);
  await a.delete(api + '/cart/items/' + productId).expect(200);
  expect(await db.cartItem.count()).toBe(0);
  await a
    .post(api + '/cart/items')
    .send({ quantity: 1, productId })
    .expect(200);
  await a.delete(api + '/cart/items').expect(200);
  expect((await a.get(api + '/cart')).body.items).toEqual([]);
});
it('rejects an absent cookie, invalid inputs, empty carts and unavailable stock', async () => {
  await request(app)
    .get(api + '/cart')
    .expect(404);
  const a = await guest();
  for (const quantity of [0, -1, 0.5, 100, '1'])
    await a
      .post(api + '/cart/items')
      .send({ productId, quantity })
      .expect(400);
  await a
    .post(api + '/cart/items')
    .send({ productId: randomUUID(), quantity: 1 })
    .expect(404);
  await a
    .post(api + '/cart/items')
    .send({ productId, quantity: 3 })
    .expect(409);
  await a.post(api + '/checkout/preview').expect(400);
});
it('stores shipping and immutable snapshots, empties the cart and scopes receipts', async () => {
  const { client, place } = await checkout(2);
  const { body } = await place().expect(201);
  expect(body).toMatchObject({ totalCents: 5998, status: 'PLACED' });
  expect(body.email).toBeUndefined();
  expect(await db.order.findUnique({ where: { id: body.id } })).toMatchObject({
    ...customer,
    ...shippingAddress,
  });
  expect((await db.product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(0);
  expect((await client.get(api + '/cart')).body.items).toEqual([]);
  await db.product.update({ where: { id: productId }, data: { priceCents: 9999 } });
  const receipt = await client.get(api + '/orders/' + body.id).expect(200);
  expect(receipt.body.items[0].unitPriceCents).toBe(2999);
  await (await guest()).get(api + '/orders/' + body.id).expect(404);
});
it('does not accept a client price, stale quote, or missing address', async () => {
  const { place, input } = await checkout();
  await place({ ...input, expectedTotalCents: 1 }).expect(409);
  await place({ ...input, shippingAddress: { ...shippingAddress, city: ' ' } }).expect(400);
  await db.product.update({ where: { id: productId }, data: { priceCents: 1 } });
  await place().expect(409);
  expect(await db.order.count()).toBe(0);
  expect(await db.cartItem.count()).toBe(1);
});
it('returns one receipt for simultaneous identical retries and rejects key reuse', async () => {
  const { place, input } = await checkout();
  const results = await Promise.all([place(), place()]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 201]);
  expect(results[0]!.body).toEqual(results[1]!.body);
  await place({ ...input, customer: { ...customer, name: 'Changed' } }).expect(409);
  expect(await db.order.count()).toBe(1);
});
it('sells the last unit exactly once across two independent guests', async () => {
  await db.product.update({ where: { id: productId }, data: { stock: 1 } });
  const [a, b] = await Promise.all([checkout(), checkout()]);
  const results = await Promise.all([a.place(), b.place()]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(await db.order.count()).toBe(1);
  expect(await db.cartItem.count()).toBe(1);
  expect((await db.product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(0);
});
it('rolls back order, lines and inventory on a late database failure', async () => {
  const { place } = await checkout();
  await db.$executeRaw`ALTER TABLE products ADD CONSTRAINT simulate_failure CHECK (stock >= 2)`;
  try {
    await place().expect(500);
    expect(await db.order.count()).toBe(0);
    expect(await db.orderItem.count()).toBe(0);
    expect(await db.cartItem.count()).toBe(1);
    expect((await db.product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(2);
  } finally {
    await db.$executeRaw`ALTER TABLE products DROP CONSTRAINT simulate_failure`;
  }
});
