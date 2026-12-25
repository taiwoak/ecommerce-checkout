import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';
import { money, request, type Receipt } from '../lib/api-client';
import { Empty, Summary, Retry } from '../components/common';
export function ReceiptPage() {
  const { id } = useParams();
  const result = useQuery({
    queryKey: ['receipt', id],
    queryFn: () => request<Receipt>('/orders/' + id),
  });
  if (result.isError)
    return result.error.message === 'Receipt not found.' ? (
      <Empty title="Receipt unavailable" text="Use the browser where you placed your order." />
    ) : (
      <Retry />
    );
  const order = result.data;
  if (!order) return <p className="loading">Loading receipt…</p>;
  return (
    <div className="receipt">
      <span className="success">
        <Check size={33} />
      </span>
      <h1>Order confirmed</h1>
      <p>Thank you for shopping with Pulse.</p>
      <aside>
        <div className="row-title">
          <h2>Order #{order.orderNumber}</h2>
          <b>{order.status}</b>
        </div>
        {order.items.map((line) => (
          <div key={line.productId} className="mini-line">
            <img className="thumb" src={line.imageUrl} alt="" />
            <div>
              {line.productName}
              <p>
                {line.color} · Qty {line.quantity}
              </p>
            </div>
            <strong>{money(line.lineTotalCents)}</strong>
          </div>
        ))}
        <Summary totals={order} />
      </aside>
      <Link className="primary" to="/">
        Continue shopping <ArrowRight size={18} />
      </Link>
    </div>
  );
}
