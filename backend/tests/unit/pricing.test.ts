import { describe, expect, it } from 'vitest';
import { calculateCart, validateCart } from '../../src/modules/checkout/pricing.service.js';
const product = { id: 'one', name: 'Speaker', active: true, priceCents: 1999, stock: 5 };
const lines = [{ product, quantity: 3 }];
describe('USD pricing', () => {
  it('uses integer cents and free shipping', () => {
    expect(calculateCart(1, lines)).toMatchObject({
      subtotalCents: 5997,
      totalCents: 5997,
      currency: 'USD',
    });
  });
  it('invalidates a quote on edits or price changes', () => {
    const first = calculateCart(1, lines).quote;
    expect(calculateCart(2, lines).quote).not.toBe(first);
    expect(
      calculateCart(1, [{ quantity: 3, product: { ...product, priceCents: 2000 } }]).quote,
    ).not.toBe(first);
  });
  it('refuses empty carts, inactive products and excessive quantities', () => {
    expect(() => validateCart({ items: [] })).toThrow();
    expect(() =>
      validateCart({ items: [{ quantity: 1, product: { ...product, active: false } }] }),
    ).toThrow();
    expect(() => validateCart({ items: [{ quantity: 6, product }] })).toThrow();
  });
});
