import { Heart, Search, ShoppingBag, X, Package } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef } from 'react';

export function Header({
  count,
  search,
  setSearch,
}: {
  count: number;
  search: string;
  setSearch: (value: string) => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const catalog = pathname === '/' || pathname === '/saved';
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (e.key === '/' && e.target === document.body) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    document.addEventListener('keydown', focus);
    return () => document.removeEventListener('keydown', focus);
  }, []);
  return (
    <header>
      <div className="wrap header-inner">
        <Link to="/" className="logo" onClick={() => setSearch('')}>
          <img src="/pulse.svg" alt="" />
          Pulse
        </Link>
        <label className="search">
          <Search size={20} />
          <input
            ref={input}
            value={catalog ? search : ''}
            onChange={(e) => {
              if (!catalog) navigate('/');
              setSearch(e.target.value);
            }}
            placeholder="Search products..."
            aria-label="Search products"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearch('');
                input.current?.blur();
              }
            }}
          />
          {catalog && search ? (
            <button aria-label="Clear search" onClick={() => setSearch('')}>
              <X size={17} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
        <nav>
          <Link
            className={pathname === '/saved' ? 'saved' : ''}
            onClick={() => setSearch('')}
            to={pathname === '/saved' ? '/' : '/saved'}
            aria-label="Saved products"
          >
            <Heart size={22} fill={pathname === '/saved' ? 'currentColor' : 'none'} />
            <span>Saved</span>
          </Link>
          <Link
            to="/orders"
            aria-label="Your orders"
            className={pathname.startsWith('/orders') ? 'saved' : ''}
          >
            <Package size={22} />
            <span>Orders</span>
          </Link>
          <i />
          <Link to="/cart" aria-label={'Cart, ' + count + ' items'}>
            <ShoppingBag size={22} />
            <span>Cart</span>
            <b>{count}</b>
          </Link>
        </nav>
      </div>
    </header>
  );
}
