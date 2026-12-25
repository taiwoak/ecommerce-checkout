export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  color: string;
  imageUrl: string;
  priceCents: number;
  stock: number;
  active: boolean;
}
export type CartLine = { product: Product; quantity: number; lineTotalCents: number };
export type Totals = { totalCents: number; subtotalCents: number };
export type Cart = Totals & { items: CartLine[]; quote: string };
export type Status = 'PLACED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
export type Receipt = Totals & {
  id: string;
  orderNumber: number;
  status: Status;
  createdAt: string;
  history: { status: Status; actor: string; occurredAt: string }[];
  items: {
    productId: string;
    productName: string;
    color: string;
    quantity: number;
    imageUrl: string;
    lineTotalCents: number;
  }[];
};
export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  key?: string,
): Promise<T> {
  const response = await fetch('/api/v1' + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new ApiError(data.error.message, data.error.code, response.status);
  return data;
}
export const money = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value / 100);
export const countItems = (cart?: Cart) =>
  cart?.items.reduce((n, line) => n + line.quantity, 0) ?? 0;
export const unavailable = (line: CartLine) =>
  !line.product.active || line.quantity > line.product.stock;
