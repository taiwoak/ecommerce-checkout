import {
  extendZodWithOpenApi,
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { addItem, changeQuantity, productId, orderKey } from '../modules/cart/cart.schema.js';
import { orderInput } from '../modules/orders/orders.schema.js';

extendZodWithOpenApi(z);
const api = new OpenAPIRegistry();
api.registerComponent('securitySchemes', 'guestCart', {
  type: 'apiKey',
  in: 'cookie',
  name: 'checkout_guest',
});
const integer = z.number().int().nonnegative();
const product = api.register(
  'Product',
  z.object({
    id: productId,
    sku: z.string(),
    name: z.string(),
    category: z.string(),
    color: z.string(),
    description: z.string(),
    imageUrl: z.string(),
    priceCents: integer,
    stock: integer,
    active: z.boolean(),
  }),
);
const money = { subtotalCents: integer, totalCents: integer, currency: z.literal('USD') };
const cart = api.register(
  'Cart',
  z.object({
    ...money,
    quote: z.string(),
    items: z.array(z.object({ product, quantity: integer, lineTotalCents: integer })),
  }),
);
const receipt = api.register(
  'Order',
  z.object({
    ...money,
    id: z.uuid(),
    orderNumber: integer,
    status: z.enum(['PLACED', 'PROCESSING', 'COMPLETED', 'CANCELLED']),
    createdAt: z.iso.datetime(),
    items: z.array(
      z.object({
        productId,
        productName: z.string(),
        imageUrl: z.string(),
        color: z.string(),
        unitPriceCents: integer,
        quantity: integer,
        lineTotalCents: integer,
      }),
    ),
  }),
);
const failure = api.register(
  'Failure',
  z.object({
    error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
  }),
);
const content = (schema: z.ZodType) => ({ 'application/json': { schema } });
const body = (schema: z.ZodType) => ({ required: true, content: content(schema) });
const response = (schema: z.ZodType, description = 'OK') => ({
  description,
  content: content(schema),
});
const errors = {
  400: response(failure, 'Validation failed'),
  404: response(failure, 'Missing resource or cart cookie'),
  409: response(failure, 'Stock, quote or retry conflict'),
};
const security = [{ guestCart: [] }];
const params = z.object({ productId });
const cartResponses = { 200: response(cart), ...errors };

api.registerPath({
  method: 'get',
  path: '/health',
  tags: ['Health'],
  summary: 'Check API and database connectivity',
  responses: { 200: response(z.object({ status: z.literal('ok') })) },
});
api.registerPath({
  method: 'get',
  path: '/products',
  tags: ['Products'],
  summary: 'List active products',
  responses: { 200: response(z.array(product)) },
});
api.registerPath({
  method: 'get',
  path: '/products/{productId}',
  tags: ['Products'],
  summary: 'Find a product',
  request: { params },
  responses: { 200: response(product), ...errors },
});
api.registerPath({
  method: 'post',
  path: '/cart',
  tags: ['Cart'],
  summary: 'Start or resume a guest cart and set the cookie',
  responses: { 200: response(cart), 201: response(cart, 'Created') },
});
api.registerPath({
  method: 'get',
  path: '/cart',
  tags: ['Cart'],
  summary: 'Read the current cart',
  security,
  responses: cartResponses,
});
api.registerPath({
  method: 'post',
  path: '/cart/items',
  tags: ['Cart'],
  summary: 'Add quantity to a product',
  security,
  request: { body: body(addItem) },
  responses: cartResponses,
});
api.registerPath({
  method: 'patch',
  path: '/cart/items/{productId}',
  tags: ['Cart'],
  summary: 'Set the exact quantity',
  security,
  request: { params, body: body(changeQuantity) },
  responses: cartResponses,
});
api.registerPath({
  method: 'delete',
  path: '/cart/items/{productId}',
  tags: ['Cart'],
  summary: 'Remove one product',
  security,
  request: { params },
  responses: cartResponses,
});
api.registerPath({
  method: 'delete',
  path: '/cart/items',
  tags: ['Cart'],
  summary: 'Empty the cart',
  security,
  responses: cartResponses,
});
api.registerPath({
  method: 'post',
  path: '/checkout/preview',
  tags: ['Checkout'],
  summary: 'Check availability and get a quote without reserving inventory',
  security,
  responses: cartResponses,
});
api.registerPath({
  method: 'post',
  path: '/orders',
  tags: ['Orders'],
  summary: 'Place order using a fresh quote and a UUID retry key',
  security,
  request: { headers: z.object({ 'Idempotency-Key': orderKey }), body: body(orderInput) },
  responses: {
    201: response(receipt, 'Created'),
    200: response(receipt, 'Retry of committed request'),
    ...errors,
  },
});
api.registerPath({
  method: 'get',
  path: '/orders/{orderId}',
  tags: ['Orders'],
  summary: 'Read a receipt belonging to this guest',
  security,
  request: { params: z.object({ orderId: z.uuid() }) },
  responses: { 200: response(receipt), ...errors },
});
export const openapi = new OpenApiGeneratorV31(api.definitions).generateDocument({
  openapi: '3.1.0',
  info: {
    title: 'Pulse Checkout',
    version: '1.0.0',
    description:
      'Run POST /cart first. Your browser sends the guest cookie automatically. Monetary amounts are USD cents.',
  },
  servers: [{ url: '/api/v1' }],
});
