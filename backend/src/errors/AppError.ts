export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export const noCart = () => new AppError(404, 'CART_NOT_FOUND', 'Start a new cart to continue.');
export const missingProduct = () => new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
