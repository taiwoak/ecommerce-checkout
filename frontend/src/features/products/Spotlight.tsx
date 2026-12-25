import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '../../lib/api-client';
const picks = [
  { sku: 'MQTP3', copy: 'Immersive sound. All-day comfort.' },
  { sku: 'iphone-16-ultramarine-select-202409', copy: 'A closer look at every detail.' },
  { sku: 'mba13-skyblue-select-202503', copy: 'Light to carry. Ready for more.' },
];
export function Spotlight({ products, open }: { products: Product[]; open: (p: Product) => void }) {
  const [index, setIndex] = useState(0);
  const available = picks.filter((pick) => products.some((p) => p.sku === pick.sku && p.stock > 0));
  const current = index % available.length;
  const item = available[current];
  const product = products.find((p) => p.sku === item?.sku);
  if (!product || !item) return null;
  return (
    <section className={'hero slide-' + current} aria-label="Featured products">
      <svg className="waves" viewBox="0 0 900 330" preserveAspectRatio="none" aria-hidden>
        {Array.from({ length: 35 }, (_, i) => (
          <path
            key={i}
            d={`M-60 ${345 + i * 2} C 160 ${400 - i * 3}, 250 ${-90 + i * 11}, 500 ${135 + i * 5} S 750 ${100 - i * 5}, 950 ${30 + i * 3}`}
          />
        ))}
      </svg>
      <div className="hero-copy" aria-live="polite">
        <div className="eyebrow">
          <i />
          Featured product
        </div>
        <h1>{product.name}</h1>
        <p>{item.copy}</p>
        <button className="primary" onClick={() => open(product)}>
          Shop now <ArrowRight size={19} />
        </button>
      </div>
      <button
        className="hero-product"
        aria-label={'View ' + product.name}
        onClick={() => open(product)}
      >
        <img key={product.id} src={product.imageUrl} alt={product.name} />
      </button>
      {available.length > 1 && (
        <>
          <div className="dots">
            {available.map(({ sku }, i) => (
              <button
                key={sku}
                aria-label={'Show feature ' + (i + 1)}
                aria-pressed={current === i}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <div className="arrows">
            <button
              aria-label="Previous feature"
              onClick={() => setIndex((current + available.length - 1) % available.length)}
            >
              <ChevronLeft size={19} />
            </button>
            <button aria-label="Next feature" onClick={() => setIndex(current + 1)}>
              <ChevronRight size={19} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
