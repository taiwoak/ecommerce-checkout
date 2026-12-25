import { z } from 'zod';
export const productId = z.uuid();
export const changeQuantity = z.strictObject({ quantity: z.number().int().min(1).max(99) });
export const addItem = changeQuantity.extend({ productId });
export const orderKey = z.uuid();
