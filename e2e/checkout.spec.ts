import { expect, test, type Page } from '@playwright/test';

async function shipping(page: Page) {
  await page.getByLabel('Full name').fill('Sample Customer');
  await page.getByLabel('Email address').fill('customer@example.com');
  await page.getByLabel('Street address').fill('101 Example Street');
  await page.getByLabel('City').fill('Tbilisi');
  await page.getByLabel('Postal code').fill('0100');
  await page.getByLabel('Country').fill('Georgia');
}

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
  await shipping(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('PLACED', { exact: true })).toBeVisible();
  await expect(page.locator('.total b').last()).toHaveText('$199.00');
  await page.getByRole('link', { name: 'Cart, 0 items' }).click();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('lost success response survives reload, opens the receipt and cancels once on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Add HomePod mini in Yellow to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 items' }).click();
  await page.getByRole('link', { name: 'Checkout' }).click();
  await shipping(page);
  let writes = 0;
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    writes++;
    const success = await route.fetch();
    expect(success.status()).toBe(201);
    await route.abort('failed');
  });
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('button', { name: 'Retry order' })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem('pulse.pending-order'));
  expect(Object.keys(JSON.parse(saved!)).sort()).toEqual(['key', 'quote']);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
  expect(writes).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('pulse.pending-order'))).toBeNull();
  await page.getByRole('link', { name: 'Your orders' }).click();
  await expect(page.locator('.order-row')).toHaveCount(1);
  await page.locator('.order-row').click();
  await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
  await page.getByRole('button', { name: 'Keep order' }).click();
  await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, cancel order' }).click();
  await expect(page.getByRole('heading', { name: 'Order cancelled' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Order cancelled' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel order', exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
});

test('interruption before commit reuses the review key after refresh and re-entry', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add HomePod mini in Yellow to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 items' }).click();
  await page.getByRole('link', { name: 'Checkout' }).click();
  const keys: string[] = [];
  await page.route('**/api/v1/orders', async (route) => {
    keys.push(route.request().headers()['idempotency-key']!);
    if (keys.length === 1) return route.abort('failed');
    return route.continue();
  });
  await shipping(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('button', { name: 'Retry order' })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/No order was found for the previous attempt/)).toBeVisible();
  await shipping(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[0]).toBe(keys[1]);
  await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, cancel order' }).click();
  await expect(page.getByRole('heading', { name: 'Order cancelled' })).toBeVisible();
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
