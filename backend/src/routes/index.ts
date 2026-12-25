import { Router } from 'express';
import { prisma } from '../database/prisma.js';
import { cartRouter, guest } from '../modules/cart/cart.routes.js';
import { productId } from '../modules/cart/cart.schema.js';
import { getCart } from '../modules/cart/cart.service.js';
import { orderRouter } from '../modules/orders/orders.routes.js';
import { getProduct, listProducts } from '../modules/products/products.service.js';
export const router = Router();
router.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok' });
});
router.get('/products', async (_req, res) => {
  res.json(await listProducts());
});
router.get('/products/:productId', async (req, res) => {
  res.json(await getProduct(productId.parse(req.params.productId)));
});
router.use('/cart', cartRouter);
router.post('/checkout/preview', async (req, res) => {
  res.json(await getCart(guest(req), true));
});
router.use('/orders', orderRouter);
