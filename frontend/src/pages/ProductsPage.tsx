import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Headphones,
  Heart,
  Laptop,
  LayoutGrid,
  Plug,
  Plus,
  Smartphone,
  X,
} from 'lucide-react';
import { money, request, type Product } from '../lib/api-client';
import { selectProducts } from '../features/products/catalog';
import { Spotlight } from '../features/products/Spotlight';
import { ProductDetails } from '../features/products/ProductDetails';
import { Back, Empty, Retry } from '../components/common';
import type { CartActions } from '../features/cart/useCart';

const categories = [
  ['All products', LayoutGrid],
  ['Audio', Headphones],
  ['Phones', Smartphone],
  ['Computers', Laptop],
  ['Accessories', Plug],
] as const;
function readSaved(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem('pulse.saved') || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function ProductsPage({
  search,
  clear,
  savedOnly,
  actions,
}: {
  search: string;
  clear: () => void;
  savedOnly: boolean;
  actions: CartActions;
}) {
  const [category, setCategory] = useState('All products');
  const [sort, setSort] = useState('featured');
  const [saved, setSaved] = useState(readSaved);
  const [selected, setSelected] = useState<Product>();
  const [notice, setNotice] = useState<{ message: string; success: boolean }>();
  const { data: products, isError } = useQuery({
    queryKey: ['products'],
    queryFn: () => request<Product[]>('/products'),
  });
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), 3800);
    return () => clearTimeout(timer);
  }, [notice]);
  if (isError) return <Retry />;
  if (!products)
    return (
      <div role="status" className="loading">
        Loading products…
      </div>
    );
  const source = savedOnly ? products.filter((p) => saved.includes(p.sku)) : products;
  const visible = selectProducts(source, category, search, sort);
  const atLimit = (p: Product) =>
    (actions.cart?.items.find((line) => line.product.id === p.id)?.quantity ?? 0) >=
    Math.min(99, p.stock);
  function save(sku: string) {
    const next = saved.includes(sku) ? saved.filter((s) => s !== sku) : [...saved, sku];
    setSaved(next);
    try {
      localStorage.setItem('pulse.saved', JSON.stringify(next));
    } catch {
      setNotice({ message: 'Saved items are only available on this page.', success: false });
    }
  }
  async function add(product: Product) {
    setSelected(undefined);
    try {
      await actions.change({ action: 'add', id: product.id, quantity: 1 });
      setNotice({ message: product.name + ' added to cart', success: true });
    } catch (e) {
      setNotice({
        message: e instanceof Error ? e.message : 'Unable to add product.',
        success: false,
      });
    }
  }
  return (
    <div className="catalog">
      {savedOnly ? (
        <>
          <Back />
          <h1>Saved products</h1>
        </>
      ) : search.trim() ? (
        <h1 className="results">Results for “{search.trim()}”</h1>
      ) : (
        <Spotlight products={products} open={setSelected} />
      )}
      {savedOnly && !source.length ? (
        <Empty title="No saved products" text="Tap the heart on a product to save it here." />
      ) : (
        <>
          <div className="toolbar">
            <div className="categories">
              {categories.map(([label, Icon]) => (
                <button
                  key={label}
                  aria-pressed={category === label}
                  onClick={() => setCategory(label)}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>
            <label className="sort">
              <ArrowUpDown size={16} />
              <span>
                {{ featured: 'Sort by', low: 'Price ↑', high: 'Price ↓', name: 'Name A–Z' }[sort]}
              </span>
              <ChevronDown size={15} />
              <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="featured">Featured</option>
                <option value="low">Price: Low to high</option>
                <option value="high">Price: High to low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </label>
          </div>
          {visible.length === 0 ? (
            <div className="empty">
              <h2>No products found</h2>
              <button
                className="primary"
                onClick={() => {
                  clear();
                  setCategory('All products');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <section
              aria-label="Products"
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 product-grid"
            >
              {visible.map((p) => (
                <article key={p.id} className="card">
                  <div className="image-area">
                    <button
                      className="photo"
                      aria-label={'View ' + p.name + ' in ' + p.color}
                      onClick={() => setSelected(p)}
                    >
                      <img src={p.imageUrl} alt={p.name} loading="lazy" />
                    </button>
                    {p.stock <= 3 && (
                      <span className={'stock ' + (!p.stock ? 'sold' : '')}>
                        {p.stock ? 'Only ' + p.stock + ' left' : 'Sold out'}
                      </span>
                    )}
                    <button
                      aria-label={'Save ' + p.name + ' in ' + p.color}
                      aria-pressed={saved.includes(p.sku)}
                      className="favorite"
                      onClick={() => save(p.sku)}
                    >
                      <Heart size={19} fill={saved.includes(p.sku) ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="card-info">
                    <div>
                      <button className="name" onClick={() => setSelected(p)}>
                        {p.name}
                      </button>
                      <p>{p.color}</p>
                    </div>
                    <div className="price">
                      <strong>{money(p.priceCents)}</strong>
                      <button
                        className="add"
                        title={
                          atLimit(p)
                            ? p.stock
                              ? 'All available units in cart'
                              : 'Sold out'
                            : 'Add to cart'
                        }
                        aria-label={'Add ' + p.name + ' in ' + p.color + ' to cart'}
                        disabled={actions.busy || atLimit(p)}
                        onClick={() => add(p)}
                      >
                        <Plus size={21} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )}
        </>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice.success && <Check size={19} />}
          {notice.message}
          {notice.success && <Link to="/cart">View cart</Link>}
          <button aria-label="Dismiss" onClick={() => setNotice(undefined)}>
            <X size={17} />
          </button>
        </div>
      )}
      {selected && (
        <ProductDetails
          product={selected}
          close={() => setSelected(undefined)}
          add={() => add(selected)}
          disabled={actions.busy}
          limit={atLimit(selected)}
        />
      )}
    </div>
  );
}
