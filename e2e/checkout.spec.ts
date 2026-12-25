import { expect, test } from '@playwright/test';

test('catalog, persistent guest cart, checkout and reloadable receipt', async ({ page }) => {
  await page.goto('/');
  const product = page.getByRole('button', { name: 'Add AirPods Pro 2 in White to cart' });
  await expect(product).toBeEnabled();
  await product.click();
  await page.getByRole('link', { name: 'Cart, 1 items' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Increase AirPods Pro 2' }).click();
  await expect(page.locator('.total b').last()).toHaveText('$398.00');
  await page.getByRole('button', { name: 'Decrease AirPods Pro 2' }).click();
  await page.getByRole('link', { name: 'Checkout' }).click();
  await page.getByLabel('Full name').fill('Sample Customer');
  await page.getByLabel('Email address').fill('customer@example.com');
  await page.getByLabel('Street address').fill('101 Example Street');
  await page.getByLabel('City').fill('Tbilisi');
  await page.getByLabel('Postal code').fill('0100');
  await page.getByLabel('Country').fill('Georgia');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('PLACED')).toBeVisible();
  await expect(page.locator('.total b').last()).toHaveText('$199.00');
  await page.getByRole('link', { name: 'Cart, 0 items' }).click();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('mobile search, saved products, detail, add, and remove', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Next feature' }).click();
  await page.getByRole('button', { name: 'Shop now' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByPlaceholder('Search products...').fill('homepod yellow');
  await expect(page.locator('.card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Save HomePod mini in Yellow' }).click();
  await page.getByRole('link', { name: 'Saved products' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'View HomePod mini in Yellow' }).click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.getByRole('link', { name: 'View cart' }).click();
  await page.getByRole('button', { name: 'Remove HomePod mini' }).click();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
});
