import { Router } from 'express';
import { prisma } from '../database/prisma.js';
import { AppError } from '../errors/AppError.js';
import { databaseReady, registry, prefix } from '../middleware/monitoring.js';
import { authorize } from '../middleware/operations.js';
import { cartRouter, guest } from '../modules/cart/cart.routes.js';
import { productId } from '../modules/cart/cart.schema.js';
import { getCart } from '../modules/cart/cart.service.js';
import { orderRouter, operationsRouter } from '../modules/orders/orders.routes.js';
import { getProduct, listProducts } from '../modules/products/products.service.js';
export const router = Router();
router.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseReady.set(1);
  } catch {
    databaseReady.set(0);
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database readiness check failed.');
  }
  res.json({ status: 'ok' });
});
router.get('/health/live', (_req, res) => {
  res.json({ status: 'ok' });
});
router.get('/metrics', authorize('metrics'), async (_req, res) => {
  res.set('Content-Type', registry.contentType).send(await registry.metrics());
});
router.get('/products', async (_req, res) => {
  res.json(await listProducts());
});
router.get('/products/:productId', async (req, res) => {
  res.json(await getProduct(productId.parse(req.params.productId)));
});
router.use('/cart', prefix('/cart'), cartRouter);
router.post('/checkout/preview', async (req, res) => {
  res.json(await getCart(guest(req), true));
});
router.use('/orders', prefix('/orders'), orderRouter);
router.use('/operations/orders', prefix('/operations/orders'), operationsRouter);
