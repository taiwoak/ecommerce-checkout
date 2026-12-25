import { Router } from 'express';
import { z } from 'zod';
import { guest } from '../cart/cart.routes.js';
import { orderKey } from '../cart/cart.schema.js';
import { orderInput, statusInput } from './orders.schema.js';
import { getOrder, placeOrder, listOrders, recoverOrder } from './orders.service.js';
import { transitionOrder } from './lifecycle.service.js';
import { authorize } from '../../middleware/operations.js';
import { parseBody } from '../../middleware/validate.js';
import { orderEvents } from '../../middleware/monitoring.js';

export const orderRouter = Router();
export const operationsRouter = Router();
orderRouter.post('/', async (req, res) => {
  const key = orderKey.parse(req.get('Idempotency-Key'));
  const { created, order } = await placeOrder(guest(req), key, parseBody(orderInput, req.body));
  orderEvents.inc({ event: created ? 'PLACED' : 'REPLAY' });
  res.status(created ? 201 : 200).json(order);
});
orderRouter.get('/', async (req, res) => {
  res.json(await listOrders(guest(req)));
});
orderRouter.get('/recovery', async (req, res) => {
  const order = await recoverOrder(guest(req), orderKey.parse(req.get('Idempotency-Key')));
  orderEvents.inc({ event: 'RECOVERY' });
  res.json(order);
});
orderRouter.get('/:orderId', async (req, res) => {
  res.json(await getOrder(guest(req), z.uuid().parse(req.params.orderId)));
});
orderRouter.post('/:orderId/cancel', async (req, res) => {
  const { order, changed } = await transitionOrder(z.uuid().parse(req.params.orderId), {
    actor: 'GUEST',
    hash: guest(req),
    status: 'CANCELLED',
  });
  if (changed) orderEvents.inc({ event: order.status });
  res.json(order);
});
operationsRouter.patch('/:orderId/status', authorize('orders'), async (req, res) => {
  const { order, changed } = await transitionOrder(z.uuid().parse(req.params.orderId), {
    actor: 'OPERATOR',
    ...parseBody(statusInput, req.body),
  });
  if (changed) orderEvents.inc({ event: order.status });
  res.json(order);
});
