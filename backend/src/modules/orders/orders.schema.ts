import { z } from 'zod';
const text = z.string().trim().min(1).max(120);
export const orderInput = z.strictObject({
  customer: z.strictObject({ name: text, email: z.email().max(254) }),
  shippingAddress: z.strictObject({
    addressLine1: text,
    addressLine2: text.optional(),
    city: text,
    region: text.optional(),
    postalCode: text.max(24),
    country: text,
  }),
  quote: z.string().regex(/^[0-9a-f]{64}$/),
  expectedTotalCents: z.number().int().min(0).max(2147483647),
});
export type OrderInput = z.infer<typeof orderInput>;
export const statusInput = z.strictObject({
  status: z.enum(['PROCESSING', 'COMPLETED', 'CANCELLED']),
});
