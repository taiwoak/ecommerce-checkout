import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Back, Summary, Empty, Retry } from '../components/common';
import { ApiError, money, request, type Cart, type Receipt } from '../lib/api-client';
import type { CartActions } from '../features/cart/useCart';
import { pendingOrder, rememberOrder, forgetOrder } from '../features/checkout/attempt';

const fields = [
  ['name', 'Full name', 'name'],
  ['email', 'Email address', 'email'],
  ['addressLine1', 'Street address', 'address-line1'],
  ['addressLine2', 'Apartment, suite, etc. (optional)', 'address-line2'],
  ['city', 'City', 'address-level2'],
  ['region', 'State / region (optional)', 'address-level1'],
  ['postalCode', 'Postal code', 'postal-code'],
  ['country', 'Country', 'country-name'],
] as const;

export function CheckoutPage({ actions }: { actions: CartActions }) {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [retryKey, setRetryKey] = useState<string>();
  const [retry, setRetry] = useState(false);
  const preview = useQuery({
    queryKey: ['preview'],
    queryFn: () => request<Cart>('/checkout/preview', 'POST'),
    enabled: Boolean(actions.cart?.items.length),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const cart = preview.data;
  if (!actions.cart) return <p className="loading">Loading checkout…</p>;
  if (preview.error instanceof ApiError)
    return (
      <div className="page">
        <Back to="/cart">Review cart</Back>
        <p className="error" role="alert">
          {preview.error.message}
        </p>
      </div>
    );
  if (preview.isError) return <Retry />;
  if (!cart && !actions.cart.items.length)
    return <Empty title="Your cart is empty" text="Add a product before checking out." />;
  if (!cart) return <p className="loading">Checking prices and stock…</p>;
  async function place(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!cart || pending) return;
    const values = Object.fromEntries(
      Array.from(new FormData(e.currentTarget))
        .map(([k, v]) => [k, String(v).trim()])
        .filter(([, v]) => v),
    );
    const { name, email, ...shippingAddress } = values;
    const prior = pendingOrder();
    const key = retryKey ?? (prior?.quote === cart.quote ? prior.key : crypto.randomUUID());
    const body = {
      customer: { name, email },
      shippingAddress,
      quote: cart.quote,
      expectedTotalCents: cart.totalCents,
    };
    setPending(true);
    setError('');
    rememberOrder(key, cart.quote);
    try {
      const order = await request<Receipt>('/orders', 'POST', body, key);
      forgetOrder(key);
      cache.setQueryData(['receipt', order.id], order);
      void cache.invalidateQueries({ queryKey: ['orders'] });
      void cache.invalidateQueries({ queryKey: ['products'] });
      void cache.invalidateQueries({ queryKey: ['cart'] });
      navigate('/orders/' + order.id, { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) {
        setError(e.message);
        setRetry(false);
        forgetOrder(key);
        setRetryKey(undefined);
        if (e.status === 409) {
          await Promise.all([preview.refetch(), cache.invalidateQueries({ queryKey: ['cart'] })]);
        }
      } else {
        setRetryKey(key);
        setRetry(true);
        setError(
          'We couldn’t confirm your order. Retry with the same details to check its status.',
        );
      }
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="page">
      <Back to="/cart">Back to cart</Back>
      <h1>Checkout</h1>
      <form className="checkout-grid" onSubmit={place}>
        <section>
          <h2>Contact information</h2>
          <div className="fields">
            {fields.map(([id, label, autocomplete], i) => (
              <div key={id} className={i === 2 || i === 3 ? 'wide' : ''}>
                {i === 2 && <h2>Shipping address</h2>}
                <label>
                  {label}
                  <input
                    name={id}
                    type={id === 'email' ? 'email' : 'text'}
                    autoComplete={autocomplete}
                    readOnly={pending || retry}
                    required={id !== 'addressLine2' && id !== 'region'}
                    maxLength={id === 'postalCode' ? 24 : id === 'email' ? 254 : 120}
                    pattern={id === 'email' ? undefined : '.*\\S.*'}
                  />
                </label>
              </div>
            ))}
          </div>
        </section>
        <aside>
          <h2>Order summary</h2>
          {cart.items.map((line) => (
            <div key={line.product.id} className="mini-line">
              <img className="thumb" src={line.product.imageUrl} alt="" />
              <div>
                {line.product.name}
                <p>
                  {line.product.color} · Qty {line.quantity}
                </p>
              </div>
              <strong>{money(line.lineTotalCents)}</strong>
            </div>
          ))}
          <Summary totals={cart}>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="primary" disabled={pending || preview.isFetching}>
              {pending ? 'Placing order…' : retry ? 'Retry order' : 'Place order'}{' '}
              <ArrowRight size={18} />
            </button>
            <p className="caption">Demo checkout · No payment required</p>
          </Summary>
        </aside>
      </form>
    </div>
  );
}
