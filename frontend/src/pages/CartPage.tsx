import { Minus, Plus, Trash2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Back, Empty, Summary } from '../components/common';
import { money, unavailable } from '../lib/api-client';
import type { CartActions } from '../features/cart/useCart';

export function CartPage({ actions: { cart, busy, change } }: { actions: CartActions }) {
  const [error, setError] = useState('');
  if (!cart) return <p className="loading">Loading cart…</p>;
  if (!cart.items.length)
    return <Empty title="Your cart is empty" text="Add a product to start your order." />;
  async function edit(input: Parameters<typeof change>[0]) {
    setError('');
    try {
      await change(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    }
  }
  const blocked = cart.items.some(unavailable);
  return (
    <div className="page">
      <Back />
      <h1>Shopping cart</h1>
      <div className="checkout-grid">
        <section>
          <div className="row-title">
            <h2>Your items</h2>
            <button disabled={busy} onClick={() => edit({ action: 'clear' })}>
              Clear cart
            </button>
          </div>
          {cart.items.map((line) => {
            const { product: p, quantity } = line;
            const update = (n: number) => edit({ action: 'set', id: p.id, quantity: n });
            return (
              <article className="cart-line" key={p.id}>
                <img className="thumb" src={p.imageUrl} alt="" />
                <div className="line-copy">
                  <h3>{p.name}</h3>
                  <p>
                    {p.color} · {money(p.priceCents)} each
                  </p>
                  {unavailable(line) && (
                    <p className="error">
                      {p.active && p.stock
                        ? 'Only ' + p.stock + ' left. Reduce quantity.'
                        : 'Sold out. Remove to continue.'}
                    </p>
                  )}
                  <div className="controls">
                    <div className="stepper">
                      <button
                        disabled={busy || quantity === 1 || !p.stock || !p.active}
                        aria-label={'Decrease ' + p.name}
                        onClick={() => update(Math.min(quantity - 1, p.stock))}
                      >
                        <Minus size={16} />
                      </button>
                      <span>{quantity}</span>
                      <button
                        disabled={busy || quantity >= Math.min(99, p.stock) || !p.active}
                        aria-label={'Increase ' + p.name}
                        onClick={() => update(quantity + 1)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <button
                      disabled={busy}
                      aria-label={'Remove ' + p.name}
                      onClick={() => edit({ action: 'remove', id: p.id })}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
                <strong>{money(line.lineTotalCents)}</strong>
              </article>
            );
          })}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </section>
        <aside>
          <h2>Order summary</h2>
          <Summary totals={cart}>
            {blocked || busy ? (
              <button disabled className="primary">
                Checkout
              </button>
            ) : (
              <Link className="primary" to="/checkout">
                Checkout <ArrowRight size={19} />
              </Link>
            )}
          </Summary>
        </aside>
      </div>
    </div>
  );
}
