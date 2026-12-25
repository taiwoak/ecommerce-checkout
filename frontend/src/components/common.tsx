import { ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { money, type Totals } from '../lib/api-client';
import type { ReactNode } from 'react';

export function Back({
  to = '/',
  children = 'Continue shopping',
}: {
  to?: string;
  children?: ReactNode;
}) {
  return (
    <Link className="back" to={to}>
      <ArrowLeft size={17} />
      {children}
    </Link>
  );
}
export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <ShoppingBag size={42} strokeWidth={1.5} />
      <h2>{title}</h2>
      <p>{text}</p>
      <Link to="/" className="primary">
        Shop products <ArrowRight size={18} />
      </Link>
    </div>
  );
}
export function Retry({ text = 'We couldn’t load this page.' }: { text?: string }) {
  return (
    <div className="empty" role="alert">
      <h2>{text}</h2>
      <button className="primary" onClick={() => location.reload()}>
        Try again
      </button>
    </div>
  );
}
export function Summary({ totals, children }: { totals: Totals; children?: ReactNode }) {
  return (
    <div className="totals">
      <div>
        <span>Subtotal</span>
        <span>{money(totals.subtotalCents)}</span>
      </div>
      <div>
        <span>Shipping</span>
        <span className="free">Free</span>
      </div>
      <div className="total">
        <b>Total</b>
        <b>{money(totals.totalCents)}</b>
      </div>
      {children}
    </div>
  );
}
