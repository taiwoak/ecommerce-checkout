import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, request, type Receipt } from '../../lib/api-client';

export function CancelOrder({ order }: { order: Receipt }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState('');
  const cache = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => request<Receipt>('/orders/' + order.id + '/cancel', 'POST'),
    onSuccess: (updated) => {
      cache.setQueryData(['receipt', order.id], updated);
      void cache.invalidateQueries({ queryKey: ['products'] });
      void cache.invalidateQueries({ queryKey: ['cart'] });
    },
    onError: (error) => {
      setMessage(
        error instanceof ApiError && error.status === 409
          ? 'The order status changed. Check the updated receipt.'
          : 'We couldn’t confirm cancellation. Refresh your receipt or try again.',
      );
      void cache.invalidateQueries({ queryKey: ['receipt', order.id] });
    },
    onSettled: () => {
      dialog.current?.close();
      void cache.invalidateQueries({ queryKey: ['orders'] });
    },
  });
  return (
    <>
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
      {order.status === 'PLACED' && (
        <>
          <button
            className="cancel-link"
            onClick={() => {
              setMessage('');
              dialog.current?.showModal();
            }}
          >
            Cancel order
          </button>
          <dialog
            ref={dialog}
            aria-labelledby="cancel-title"
            className="cancel-dialog"
            onCancel={(e) => {
              if (cancel.isPending) e.preventDefault();
            }}
          >
            <h2 id="cancel-title">Cancel order #{order.orderNumber}?</h2>
            <p>
              This cancels the entire order and returns all items to stock. You can’t undo this
              action.
            </p>
            <div>
              <button
                disabled={cancel.isPending}
                className="secondary"
                onClick={() => dialog.current?.close()}
              >
                Keep order
              </button>
              <button
                disabled={cancel.isPending}
                className="primary"
                onClick={() => cancel.mutate()}
              >
                {cancel.isPending ? 'Cancelling…' : 'Yes, cancel order'}
              </button>
            </div>
          </dialog>
        </>
      )}
    </>
  );
}
