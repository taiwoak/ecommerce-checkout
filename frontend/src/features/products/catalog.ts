import type { Product } from '../../lib/api-client';
export function selectProducts(
  products: Product[],
  category: string,
  search: string,
  sort: string,
) {
  const words = search.trim().toLowerCase().split(/\s+/);
  const result = products.filter(
    (p) =>
      (category === 'All products' || p.category === category) &&
      words.every((word) => [p.name, p.category, p.color].join(' ').toLowerCase().includes(word)),
  );
  if (sort === 'low') result.sort((a, b) => a.priceCents - b.priceCents);
  if (sort === 'high') result.sort((a, b) => b.priceCents - a.priceCents);
  if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name));
  return result;
}
