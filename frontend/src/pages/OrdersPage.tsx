import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Back, Empty, Retry } from '../components/common';
import { money, request, type Receipt } from '../lib/api-client';

export function OrdersPage() {
  const result = useQuery({
    queryKey: ['orders'],
    queryFn: () => request<Receipt[]>('/orders'),
    staleTime: 0,
  });
  if (result.isError) return <Retry text="Unable to load your orders." />;
  if (!result.data)
    return (
      <p role="status" className="loading">
        Loading orders…
      </p>
    );
  if (!result.data.length)
    return <Empty title="No orders yet" text="Orders placed in this browser will appear here." />;
  return (
    <div className="page orders">
      <Back />
      <h1>Your orders</h1>
      <p>View receipts and track orders placed in this browser.</p>
      {result.data.map((order) => (
        <Link key={order.id} to={'/orders/' + order.id} className="order-row">
          <img className="thumb" src={order.items[0]?.imageUrl} alt="" />
          <div>
            <h3>Order #{order.orderNumber}</h3>
            <p>
              {new Date(order.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </p>
          </div>
          <div>
            <strong>{money(order.totalCents)}</strong>
            <span className={'status ' + order.status}>{order.status}</span>
          </div>
          <ChevronRight size={19} />
        </Link>
      ))}
    </div>
  );
}
