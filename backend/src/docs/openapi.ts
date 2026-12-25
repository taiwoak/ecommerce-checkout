import {
  extendZodWithOpenApi,
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { addItem, changeQuantity, productId, orderKey } from '../modules/cart/cart.schema.js';
import { orderInput, statusInput } from '../modules/orders/orders.schema.js';

extendZodWithOpenApi(z);
const api = new OpenAPIRegistry();
api.registerComponent('securitySchemes', 'bearerToken', {
  type: 'http',
  scheme: 'bearer',
  description:
    'Use the local operations token. The separate read-only metrics token only grants metrics access.',
});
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
    history: z.array(
      z.object({
        status: z.enum(['PLACED', 'PROCESSING', 'COMPLETED', 'CANCELLED']),
        actor: z.enum(['GUEST', 'OPERATOR', 'SYSTEM']),
        occurredAt: z.iso.datetime(),
      }),
    ),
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
const serverErrors = {
  500: response(
    failure,
    'Unexpected server error. An interrupted write can be retried with the same key.',
  ),
  503: response(failure, 'Temporary dependency outage. Check Retry-After.'),
};
const readErrors = {
  ...serverErrors,
  400: response(failure, 'Malformed request, invalid path or header, or missing field'),
  404: response(failure, 'Missing resource or cart cookie'),
};
const conflict = response(
  failure,
  'Current stock, reviewed quote, unique key or order state conflict',
);
const unprocessable = response(failure, 'Invalid field value or business rule violation');
const errors = {
  ...readErrors,
  409: conflict,
  413: response(failure, 'Request body over 16 KB'),
  415: response(failure, 'Unsupported request encoding'),
  422: unprocessable,
};
const restricted = {
  401: response(failure, 'Missing or invalid bearer token'),
  403: response(failure, 'Insufficient scope'),
};
const bearer = [{ bearerToken: [] }];
const orderParams = z.object({ orderId: z.uuid() });
const keyHeader = z.object({ 'Idempotency-Key': orderKey });
const security = [{ guestCart: [] }];
const params = z.object({ productId });
const cartResponses = { 200: response(cart), ...readErrors };

api.registerPath({
  method: 'get',
  path: '/health',
  tags: ['Health'],
  summary: 'Check API and database connectivity',
  responses: { 200: response(z.object({ status: z.literal('ok') })), ...serverErrors },
});
api.registerPath({
  method: 'get',
  path: '/health/live',
  tags: ['Health'],
  summary: 'Check the running process independently of PostgreSQL',
  responses: { 200: response(z.object({ status: z.literal('ok') })) },
});
api.registerPath({
  method: 'get',
  path: '/metrics',
  security: bearer,
  tags: ['Operations'],
  summary: 'Scrape Prometheus metrics using a read-only metrics token or an operations token',
  responses: {
    200: {
      description: 'Prometheus exposition format',
      content: { 'text/plain': { schema: z.string() } },
    },
    401: restricted[401],
    ...serverErrors,
  },
});
api.registerPath({
  method: 'get',
  path: '/products',
  tags: ['Products'],
  summary: 'List active products',
  responses: { 200: response(z.array(product)), ...serverErrors },
});
api.registerPath({
  method: 'get',
  path: '/products/{productId}',
  tags: ['Products'],
  summary: 'Find a product',
  request: { params },
  responses: { 200: response(product), ...readErrors },
});
api.registerPath({
  method: 'post',
  path: '/cart',
  tags: ['Cart'],
  summary: 'Start or resume a guest cart and set the cookie',
  responses: { 200: response(cart), 201: response(cart, 'Created'), ...serverErrors },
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
  responses: { ...cartResponses, ...errors },
});
api.registerPath({
  method: 'patch',
  path: '/cart/items/{productId}',
  tags: ['Cart'],
  summary: 'Set the exact quantity',
  security,
  request: { params, body: body(changeQuantity) },
  responses: { ...cartResponses, ...errors },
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
  responses: { ...cartResponses, 409: conflict, 422: unprocessable },
});
api.registerPath({
  method: 'post',
  path: '/orders',
  tags: ['Orders'],
  summary: 'Place order using a fresh quote and a UUID retry key',
  security,
  request: { headers: keyHeader, body: body(orderInput) },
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
  request: { params: orderParams },
  responses: { 200: response(receipt), ...readErrors },
});
api.registerPath({
  method: 'get',
  path: '/orders',
  tags: ['Orders'],
  security,
  summary: 'List only this guest’s receipts, newest first',
  responses: { 200: response(z.array(receipt)), ...readErrors },
});
api.registerPath({
  method: 'get',
  path: '/orders/recovery',
  tags: ['Orders'],
  security,
  summary: 'Recover a committed receipt using the guest cookie and original retry key',
  request: { headers: keyHeader },
  responses: {
    200: response(receipt),
    ...readErrors,
    404: response(failure, 'No committed order for this guest and key'),
  },
});
api.registerPath({
  method: 'post',
  path: '/orders/{orderId}/cancel',
  tags: ['Orders'],
  security,
  summary: 'Cancel a PLACED order belonging to this guest. Replays leave stock unchanged.',
  request: { params: orderParams },
  responses: {
    200: response(receipt, 'Cancelled or already cancelled'),
    ...readErrors,
    409: response(failure, 'The order is processing or completed'),
  },
});
api.registerPath({
  method: 'patch',
  path: '/operations/orders/{orderId}/status',
  tags: ['Operations'],
  security: bearer,
  summary: 'Advance fulfilment or cancel a pending order using an operator token',
  description:
    'PLACED → PROCESSING → COMPLETED. Cancellation is allowed from PLACED and PROCESSING. An identical target returns the current receipt without repeating any side effects.',
  request: { params: orderParams, body: body(statusInput) },
  responses: { 200: response(receipt), ...restricted, ...errors },
});
export const openapi = new OpenApiGeneratorV31(api.definitions).generateDocument({
  openapi: '3.1.0',
  info: {
    title: 'Pulse Checkout',
    version: '1.1.0',
    description:
      'Run POST /cart first. Your browser sends the guest cookie automatically. Monetary amounts are USD cents.',
  },
  servers: [{ url: '/api/v1' }],
});
