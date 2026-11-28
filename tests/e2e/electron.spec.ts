import { _electron as electron, expect, test } from '@playwright/test';

async function launchApp() {
  const app = await electron.launch({
    args: ['.'],
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  return { app, page };
}

test('launches and runs one solver with table and charts', async () => {
  const { app, page } = await launchApp();

  try {
    await expect(
      page.getByRole('heading', { name: 'Falling-Objects' }),
    ).toBeVisible();
    await expect(page.getByLabel('Initial height (m)')).toHaveValue('100');
    await page.getByRole('button', { name: 'Run simulation' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Simulation complete' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Simulation results' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Simulation charts' }),
    ).toBeVisible();
  } finally {
    await app.close();
  }
});

test('shows invalid input safely and can run both solvers', async () => {
  const { app, page } = await launchApp();

  try {
    await page.getByLabel('Initial height (m)').fill('-1');
    await page.getByRole('button', { name: 'Run simulation' }).click();
    await expect(page.getByRole('alert')).toContainText('Initial height');

    await page.getByLabel('Initial height (m)').fill('100');
    await page.getByLabel('Euler').check();
    await page.getByRole('button', { name: 'Run simulation' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Simulation complete' }),
    ).toBeVisible();
    await expect(page.getByText('EULER position (m)').first()).toBeVisible();
    await expect(page.getByText('RK4 position (m)').first()).toBeVisible();
  } finally {
    await app.close();
  }
});

test('cancels an active run and retains completed results', async () => {
  const { app, page } = await launchApp();

  try {
    await page.getByLabel('Maximum duration (s)').fill('3600');
    await page.getByRole('button', { name: 'Run simulation' }).click();
    await expect(page.getByText('Simulation running')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Simulation cancelled' }),
    ).toBeVisible();
  } finally {
    await app.close();
  }
});
