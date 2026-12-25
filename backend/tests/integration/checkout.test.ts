import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { it, expect, afterAll, beforeEach, vi } from 'vitest';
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
  return { client, place, input, key };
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
  expect(spec.body.paths['/orders/recovery'].get.parameters[0].name).toBe('Idempotency-Key');
  expect(spec.body.paths['/orders/{orderId}/cancel'].post.responses).toHaveProperty('409');
  expect(spec.body.paths['/operations/orders/{orderId}/status'].patch.security).toEqual([
    { bearerToken: [] },
  ]);
  expect(spec.body.paths['/cart/items'].post.responses).toHaveProperty('422');
  expect(spec.body.paths['/health'].get.responses).toHaveProperty('503');
  expect(spec.body.components.schemas.Order.properties.history.type).toBe('array');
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
      .expect(422);
  await a
    .post(api + '/cart/items')
    .send({ productId: randomUUID(), quantity: 1 })
    .expect(404);
  await a
    .post(api + '/cart/items')
    .send({ productId, quantity: 3 })
    .expect(409);
  await a.post(api + '/checkout/preview').expect(422);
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
  await place({ ...input, shippingAddress: { ...shippingAddress, city: ' ' } }).expect(422);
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

const operator = (id: string, status: string, token = process.env.OPERATIONS_TOKEN) =>
  request(app)
    .patch(api + '/operations/orders/' + id + '/status')
    .set('Authorization', 'Bearer ' + token)
    .send({ status });
const cancelPath = (id: string) => api + '/orders/' + id + '/cancel';
const stock = async () => (await db.product.findUniqueOrThrow({ where: { id: productId } })).stock;

it('restores each purchased quantity exactly once under concurrent cancellation and order replay', async () => {
  const client = await guest();
  const extra = await db.product.create({ data: { ...products[1]!, position: 1, stock: 5 } });
  for (const [id, n] of [
    [productId, 2],
    [extra.id, 3],
  ] as const) {
    await client
      .post(api + '/cart/items')
      .send({ productId: id, quantity: n })
      .expect(200);
  }
  const { place } = await review(client);
  const { body } = await place().expect(201);
  const path = cancelPath(body.id);
  await (await guest()).post(path).expect(404);
  expect(await stock()).toBe(0);
  // Retiring a product cannot lose stock or reactivate it when the order is cancelled.
  await db.product.update({ where: { id: extra.id }, data: { active: false } });
  const replies = await Promise.all([
    client.post(path),
    client.post(path),
    operator(body.id, 'CANCELLED'),
  ]);
  for (const reply of replies) {
    expect(reply.status).toBe(200);
    expect(reply.body.status).toBe('CANCELLED');
    expect(reply.body.history).toHaveLength(2);
  }
  expect((await client.post(path).expect(200)).body).toEqual(replies[0]!.body);
  expect((await place().expect(200)).body.status).toBe('CANCELLED');
  expect(await stock()).toBe(2);
  expect(await db.product.findUnique({ where: { id: extra.id } })).toMatchObject({
    stock: 5,
    active: false,
  });
  expect(await db.orderStatusEvent.count({ where: { status: 'CANCELLED' } })).toBe(1);
  await operator(body.id, 'PROCESSING').expect(409);
});

it('enforces fulfilment authority, history, sequence and terminal states', async () => {
  const { client, place } = await checkout();
  const {
    body: { id },
  } = await place().expect(201);
  await request(app)
    .patch(api + '/operations/orders/' + id + '/status')
    .send({ status: 'PROCESSING' })
    .expect(401);
  await operator(id, 'PROCESSING', 'wrong').expect(401);
  await operator(id, 'PROCESSING', process.env.METRICS_TOKEN).expect(403);
  await operator(id, 'COMPLETED').expect(409);
  await operator(id, 'UNKNOWN').expect(422);
  await operator(id, 'PROCESSING').expect(200);
  await operator(id, 'PROCESSING').expect(200);
  await client.post(cancelPath(id)).expect(409);
  const { body } = await operator(id, 'COMPLETED').expect(200);
  expect(body.history).toMatchObject([
    { status: 'PLACED', actor: 'GUEST' },
    { status: 'PROCESSING', actor: 'OPERATOR' },
    { status: 'COMPLETED', actor: 'OPERATOR' },
  ]);
  await operator(id, 'CANCELLED').expect(409);
  await operator(id, 'PROCESSING').expect(409);
  await client.post(cancelPath(id)).expect(409);
  expect(await stock()).toBe(1);
});

it('serializes completion against operator cancellation during processing', async () => {
  const { place } = await checkout();
  const {
    body: { id },
  } = await place();
  await operator(id, 'PROCESSING').expect(200);
  const responses = await Promise.all([operator(id, 'COMPLETED'), operator(id, 'CANCELLED')]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  const final = responses.find((r) => r.status === 200)!.body.status;
  expect(await stock()).toBe(final === 'COMPLETED' ? 1 : 2);
  expect(await db.orderStatusEvent.count()).toBe(3);
});

it('rolls back a cancellation when restoring inventory fails, then supports a safe retry', async () => {
  const { client, place } = await checkout();
  const {
    body: { id },
  } = await place();
  await db.$executeRaw`ALTER TABLE products ADD CONSTRAINT simulate_restore_failure CHECK (stock <= 1)`;
  try {
    const failed = await client.post(cancelPath(id)).expect(500);
    expect(failed.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(failed.body)).not.toContain('simulate_restore_failure');
    expect((await db.order.findUniqueOrThrow({ where: { id } })).status).toBe('PLACED');
    expect(await db.orderStatusEvent.count()).toBe(1);
    expect(await stock()).toBe(1);
  } finally {
    await db.$executeRaw`ALTER TABLE products DROP CONSTRAINT simulate_restore_failure`;
  }
  await client.post(cancelPath(id)).expect(200);
  expect(await stock()).toBe(2);
});

it('recovers a committed order by key, scoped to the guest, without personal details', async () => {
  const { client, place, key } = await checkout();
  const other = await guest();
  const path = api + '/orders/recovery';
  await client.get(path).expect(400);
  await client.get(path).set('Idempotency-Key', key).expect(404);
  const { body } = await place().expect(201);
  expect((await client.get(path).set('Idempotency-Key', key).expect(200)).body).toEqual(body);
  await other.get(path).set('Idempotency-Key', key).expect(404);
  await other.get(api + '/orders').expect(200, []);
  await client.get(api + '/orders').expect(200, [body]);
  expect(body.addressLine1).toBeUndefined();
  expect(body.idempotencyKey).toBeUndefined();
  expect(await db.order.count()).toBe(1);
});

it('distinguishes malformed and missing fields from invalid values and treats text as data', async () => {
  const { client, input, place } = await checkout();
  const add = () => client.post(api + '/cart/items');
  await add().type('json').send('{').expect(400);
  await add().send({ productId }).expect(400);
  await add().send({ quantity: 2 }).expect(400);
  await add().send({ productId, quantity: -2 }).expect(422);
  await add().send({ productId, quantity: 1, priceCents: 1 }).expect(422);
  await client
    .post(api + '/orders')
    .send(input)
    .expect(400);
  await client.get(api + '/orders/invalid').expect(400);
  await client
    .patch(api + '/cart/items/invalid')
    .send({ quantity: 2 })
    .expect(400);
  await client.get(api + '/products/invalid').expect(400);
  const name = "Renée O'Connor";
  const { body } = await place({ ...input, customer: { ...customer, name } }).expect(201);
  expect((await db.order.findUniqueOrThrow({ where: { id: body.id } })).name).toBe(name);
});

it('reports readiness separately from liveness and keeps request data out of metrics', async () => {
  const health = await request(app)
    .get(api + '/health/live')
    .expect(200);
  expect(health.headers['x-request-id']).toBeTruthy();
  const query = vi.spyOn(db, '$queryRaw').mockRejectedValueOnce(new Error('unavailable'));
  try {
    const failure = await request(app)
      .get(api + '/health')
      .expect(503);
    expect(failure.headers['retry-after']).toBe('5');
    await request(app)
      .get(api + '/health/live')
      .expect(200);
  } finally {
    query.mockRestore();
  }
  await request(app)
    .get(api + '/health')
    .expect(200);
  await request(app)
    .get(api + '/metrics')
    .expect(401);
  await request(app)
    .get(api + '/products/' + productId)
    .expect(200);
  const metrics = await request(app)
    .get(api + '/metrics')
    .set('Authorization', 'Bearer ' + process.env.METRICS_TOKEN)
    .expect(200);
  expect(metrics.text).toContain('checkout_http_requests_total');
  expect(metrics.text).toContain('checkout_database_ready 1');
  expect(metrics.text).toContain('/products/:productId');
  expect(metrics.text).not.toContain(productId);
  expect(metrics.text).not.toContain(process.env.METRICS_TOKEN);
});
