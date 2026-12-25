import { prisma } from '../../database/prisma.js';
import { missingProduct } from '../../errors/AppError.js';
export const publicProduct = {
  id: true,
  sku: true,
  name: true,
  category: true,
  color: true,
  description: true,
  imageUrl: true,
  priceCents: true,
  stock: true,
  active: true,
} as const;
export function listProducts() {
  return prisma.product.findMany({
    where: { active: true },
    select: publicProduct,
    orderBy: [{ position: 'asc' }, { sku: 'asc' }],
  });
}
export async function getProduct(id: string) {
  const product = await prisma.product.findFirst({
    where: { id, active: true },
    select: publicProduct,
  });
  if (!product) throw missingProduct();
  return product;
}
