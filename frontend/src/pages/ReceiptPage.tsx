import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Check, ArrowRight, Package, X } from 'lucide-react';
import { ApiError, money, request, type Receipt } from '../lib/api-client';
import { CancelOrder } from '../features/checkout/CancelOrder';
import { Empty, Summary, Retry } from '../components/common';
export function ReceiptPage() {
  const { id } = useParams();
  const result = useQuery({
    queryKey: ['receipt', id],
    queryFn: () => request<Receipt>('/orders/' + id),
    staleTime: 0,
    refetchInterval: (query) =>
      ['PLACED', 'PROCESSING'].includes(query.state.data?.status ?? '') ? 15000 : false,
  });
  if (result.isError)
    return result.error instanceof ApiError && result.error.status === 404 ? (
      <Empty title="Receipt unavailable" text="Use the browser where you placed your order." />
    ) : (
      <Retry />
    );
  const order = result.data;
  if (!order) return <p className="loading">Loading receipt…</p>;
  const [title, description] = {
    PLACED: ['Order confirmed', 'Thank you for shopping with Pulse.'],
    PROCESSING: ['Order processing', 'Your order is being prepared.'],
    COMPLETED: ['Order completed', 'Your order has been fulfilled.'],
    CANCELLED: ['Order cancelled', 'All items have been returned to stock.'],
  }[order.status];
  const Icon = order.status === 'CANCELLED' ? X : order.status === 'PROCESSING' ? Package : Check;
  return (
    <div className="receipt">
      <span className={'success ' + order.status}>
        <Icon size={33} />
      </span>
      <h1 aria-live="polite">{title}</h1>
      <p>{description}</p>
      <aside>
        <div className="row-title">
          <h2>Order #{order.orderNumber}</h2>
          <b className={order.status}>{order.status}</b>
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
        <ol aria-label="Status history" className="history">
          {order.history.map((event) => (
            <li key={event.status}>
              <Check size={15} />
              {event.status[0] + event.status.slice(1).toLowerCase()}
              <time dateTime={event.occurredAt}>
                {new Date(event.occurredAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </time>
            </li>
          ))}
        </ol>
        <CancelOrder order={order} />
      </aside>
      <Link className="primary" to="/">
        Continue shopping <ArrowRight size={18} />
      </Link>
    </div>
  );
}
