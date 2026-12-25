import { useEffect, useRef } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { money, type Product } from '../../lib/api-client';
export function ProductDetails({
  product,
  close,
  add,
  disabled,
  limit,
}: {
  product: Product;
  close: () => void;
  add: () => void;
  disabled: boolean;
  limit: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onClose={close}
      aria-label={product.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-content">
        <button aria-label="Close" className="favorite" onClick={close}>
          <X size={20} />
        </button>
        <div className="detail-image">
          <img src={product.imageUrl} alt={product.name} />
        </div>
        <div className="details">
          <small>
            {product.category} · {product.color}
          </small>
          <h2>{product.name}</h2>
          <strong>{money(product.priceCents)}</strong>
          <p>{product.description}</p>
          <p>{product.stock ? product.stock + ' in stock' : 'Out of stock'}</p>
          <button className="primary" disabled={disabled || limit} onClick={add}>
            <ShoppingBag size={18} />
            {!product.stock
              ? 'Out of stock'
              : limit
                ? 'All available units in cart'
                : 'Add to cart'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
