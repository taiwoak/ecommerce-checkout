import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, type Cart } from '../../lib/api-client';

type Change =
  | { action: 'add' | 'set'; id: string; quantity: number }
  | { action: 'remove'; id: string }
  | { action: 'clear' };
function update(change: Change) {
  switch (change.action) {
    case 'add':
      return request<Cart>('/cart/items', 'POST', {
        productId: change.id,
        quantity: change.quantity,
      });
    case 'set':
      return request<Cart>('/cart/items/' + change.id, 'PATCH', { quantity: change.quantity });
    case 'remove':
      return request<Cart>('/cart/items/' + change.id, 'DELETE');
    case 'clear':
      return request<Cart>('/cart/items', 'DELETE');
  }
}

export function useCart() {
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ['cart'], queryFn: () => request<Cart>('/cart', 'POST') });
  const mutation = useMutation({
    mutationFn: update,
    onSuccess: (cart) => cache.setQueryData(['cart'], cart),
    onError: () => {
      void cache.invalidateQueries({ queryKey: ['cart'] });
      void cache.invalidateQueries({ queryKey: ['products'] });
    },
  });
  return {
    cart: query.data,
    error: query.error,
    change: mutation.mutateAsync,
    busy: mutation.isPending || query.isFetching,
  };
}
export type CartActions = ReturnType<typeof useCart>;
