import { Router, type Request } from 'express';
import { env } from '../../config/env.js';
import { parseBody } from '../../middleware/validate.js';
import { addItem, changeQuantity, productId } from './cart.schema.js';
import { editCart, getCart, guestHash, openCart } from './cart.service.js';

export const guest = (req: Request) => guestHash(req.cookies.checkout_guest);
export const cartRouter = Router();
cartRouter.post('/', async (req, res) => {
  const { created, token, cart } = await openCart(req.cookies.checkout_guest);
  res.cookie('checkout_guest', token, {
    path: '/api',
    sameSite: 'lax',
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    maxAge: 30 * 86400000,
  });
  res.status(created ? 201 : 200).json(cart);
});
cartRouter.get('/', async (req, res) => {
  res.json(await getCart(guest(req)));
});
cartRouter.post('/items', async (req, res) => {
  res.json(await editCart(guest(req), { action: 'add', ...parseBody(addItem, req.body) }));
});
cartRouter.patch('/items/:productId', async (req, res) => {
  res.json(
    await editCart(guest(req), {
      action: 'set',
      productId: productId.parse(req.params.productId),
      ...parseBody(changeQuantity, req.body),
    }),
  );
});
cartRouter.delete('/items/:productId', async (req, res) => {
  res.json(
    await editCart(guest(req), {
      action: 'remove',
      productId: productId.parse(req.params.productId),
    }),
  );
});
cartRouter.delete('/items', async (req, res) => {
  res.json(await editCart(guest(req), { action: 'clear' }));
});
