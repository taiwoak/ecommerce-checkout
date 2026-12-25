import { useState, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { pendingOrder, forgetOrder } from './attempt';
import { ApiError, request, type Receipt } from '../../lib/api-client';
import { Retry } from '../../components/common';

export function RecoverOrder({ children, quote }: { children: ReactNode; quote?: string }) {
  const [attempt, setAttempt] = useState(pendingOrder);
  const { pathname } = useLocation();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const recovery = useQuery({
    queryKey: ['recovery', attempt?.key],
    enabled: !!quote && !!attempt,
    queryFn: () => request<Receipt>('/orders/recovery', 'GET', undefined, attempt?.key),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (
      attempt &&
      quote &&
      quote !== attempt.quote &&
      recovery.error instanceof ApiError &&
      recovery.error.status === 404
    ) {
      forgetOrder(attempt.key);
      setAttempt(undefined);
      return;
    }
    if (!recovery.data || !attempt) return;
    forgetOrder(attempt.key);
    setAttempt(undefined);
    const receipt = recovery.data;
    cache.setQueryData(['receipt', receipt.id], receipt);
    void cache.invalidateQueries({ queryKey: ['cart'] });
    void cache.invalidateQueries({ queryKey: ['products'] });
    void cache.invalidateQueries({ queryKey: ['orders'] });
    navigate('/orders/' + receipt.id, { replace: true });
  }, [attempt, cache, navigate, recovery.data, recovery.error, quote]);
  if (attempt) {
    if (!quote || recovery.isPending || recovery.data)
      return (
        <p className="loading" role="status">
          Checking your previous order…
        </p>
      );
    if (!(recovery.error instanceof ApiError && recovery.error.status === 404))
      return (
        <Retry text="We couldn’t verify your previous order. Check again before resubmitting." />
      );
    if (pathname === '/checkout' && quote === attempt.quote)
      return (
        <>
          <p className="recovery-note" role="status">
            No order was found for the previous attempt. Review your cart and re-enter your details
            to try again.
          </p>
          {children}
        </>
      );
  }
  return children;
}
