import { it, expect } from 'vitest';
import { selectProducts } from './catalog';
import { money, countItems, unavailable, type Product } from '../../lib/api-client';
const item: Product = {
  id: 'a',
  sku: 'A',
  name: 'Beats',
  color: 'Sandstone',
  category: 'Audio',
  stock: 2,
  active: true,
  priceCents: 1299,
  description: '',
  imageUrl: '',
};
const items = [item, { ...item, id: 'b', name: 'Cable', category: 'Accessories', priceCents: 100 }];
it('matches terms across names and colors and applies category filters', () => {
  expect(selectProducts(items, 'Audio', 'SAND beats', 'featured')).toEqual([item]);
  expect(selectProducts(items, 'Accessories', 'beats', 'featured')).toEqual([]);
});
it('sorts by numeric price without changing featured order', () => {
  expect(selectProducts(items, 'All products', '', 'low')[0]?.id).toBe('b');
  expect(items[0]?.id).toBe('a');
});
it('formats cents and counts units from the server cart', () => {
  const line = { product: item, quantity: 2, lineTotalCents: 2598 };
  expect(money(2598)).toBe('$25.98');
  expect(countItems({ items: [line], quote: 'quote', totalCents: 2598, subtotalCents: 2598 })).toBe(
    2,
  );
  expect(unavailable(line)).toBe(false);
  expect(unavailable({ ...line, quantity: 3 })).toBe(true);
  expect(unavailable({ ...line, product: { ...item, active: false } })).toBe(true);
});
