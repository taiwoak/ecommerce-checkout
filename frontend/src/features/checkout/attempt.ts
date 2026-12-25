// Never persist the customer's name, address or email. A key is only usable
// together with the HttpOnly guest cookie and the original reviewed cart.
type Attempt = { key: string; quote: string };
const storageKey = 'pulse.pending-order';

export function pendingOrder(): Attempt | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (
      typeof data?.key === 'string' &&
      /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(data.key) &&
      typeof data.quote === 'string' &&
      /^[\da-f]{64}$/.test(data.quote)
    )
      return data;
  } catch {
    /* Storage may be disabled. Order history remains available. */
  }
}

export function rememberOrder(key: string, quote: string) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ key, quote }));
  } catch {
    /* In-page retry still works. */
  }
}

export function forgetOrder(key: string) {
  try {
    if (pendingOrder()?.key === key) localStorage.removeItem(storageKey);
  } catch {
    /* A later lookup is read-only and safe. */
  }
}
