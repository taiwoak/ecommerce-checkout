import { Router } from 'express';
import { z } from 'zod';
import { guest } from '../cart/cart.routes.js';
import { orderKey } from '../cart/cart.schema.js';
import { orderInput } from './orders.schema.js';
import { getOrder, placeOrder } from './orders.service.js';

export const orderRouter = Router();
orderRouter.post('/', async (req, res) => {
  const key = orderKey.parse(req.get('Idempotency-Key'));
  const { created, order } = await placeOrder(guest(req), key, orderInput.parse(req.body));
  res.status(created ? 201 : 200).json(order);
});
orderRouter.get('/:orderId', async (req, res) => {
  res.json(await getOrder(guest(req), z.uuid().parse(req.params.orderId)));
});
