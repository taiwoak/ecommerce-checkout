import '../src/config/env.js';
import { prisma } from '../src/database/prisma.js';
import { products } from './seeds/products.js';

async function seed() {
  for (const [position, product] of products.entries()) {
    const { stock, ...catalog } = product;
    // Restarts refresh the catalog without replenishing sold inventory.
    await prisma.product.upsert({
      where: { sku: product.sku },
      create: { ...catalog, stock, position },
      update: { ...catalog, position },
    });
  }
  console.info('Seeded ' + products.length + ' products.');
}
seed().finally(() => prisma.$disconnect());
