import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Header } from '../components/Header';
import { Empty, Retry } from '../components/common';
import { useCart } from '../features/cart/useCart';
import { countItems } from '../lib/api-client';
import { ProductsPage } from '../pages/ProductsPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ReceiptPage } from '../pages/ReceiptPage';
import { OrdersPage } from '../pages/OrdersPage';
import { RecoverOrder } from '../features/checkout/RecoverOrder';
import '../styles/orders.css';

export default function App() {
  const actions = useCart();
  const { pathname } = useLocation();
  const [search, setSearch] = useState('');
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const catalog = (
    <ProductsPage
      key={pathname}
      savedOnly={pathname === '/saved'}
      search={search}
      clear={() => setSearch('')}
      actions={actions}
    />
  );
  return (
    <>
      <Header count={countItems(actions.cart)} search={search} setSearch={setSearch} />
      <main className="wrap">
        {actions.error ? (
          <Retry text="Your cart couldn’t be loaded." />
        ) : (
          <RecoverOrder key={pathname} quote={actions.cart?.quote}>
            <Routes>
              <Route path="/" element={catalog} />
              <Route path="/saved" element={catalog} />
              <Route path="/cart" element={<CartPage actions={actions} />} />
              <Route path="/checkout" element={<CheckoutPage actions={actions} />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/orders/:id" element={<ReceiptPage />} />
              <Route
                path="*"
                element={
                  <Empty title="Page not found" text="Explore the latest products in the store." />
                }
              />
            </Routes>
          </RecoverOrder>
        )}
      </main>
    </>
  );
}
