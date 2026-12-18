import {expect, test, type Page} from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('canvas')).toBeVisible();
});

const dialog = (page: Page) => page.getByRole('dialog', {name: 'Residents'});
const row = (page: Page, id: string) => dialog(page).locator(`[data-row="${id}"]`);
async function openResidents(page: Page) {
  if (!(await dialog(page).isVisible())) await page.getByRole('button', {name: 'Residents'}).click();
  await expect(dialog(page)).toBeVisible();
}
async function journal(page: Page, id: string) {
  await openResidents(page);
  await row(page, id).getByRole('button', {name: 'Journal'}).click();
  return dialog(page).locator('.journal');
}

test('social memory survives leaving and reload', async ({page}) => {
  await page.getByRole('button', {name: 'Pause'}).click();
  await page.evaluate(() => {
    const sim = (window as any).neko.sim, [a, b] = sim.cats;
    a.resident.temperament.social = b.resident.temperament.social = .9;
    for (let n = 1; n <= 2; n++) {
      for (let i = 0; i < 600 && !sim.meet(a.id, b.id); i++) sim.step(.1);
      for (let i = 0; i < 600 && (a.resident.companions[b.id] ?? 0) < n; i++) sim.step(.1);
    }
  });
  await expect((await journal(page, 'miso')).locator('.companions')).toContainText('Sesame');
  await row(page, 'sesame').getByRole('button', {name: 'Send out'}).click();
  await expect(row(page, 'sesame')).toContainText('Out');
  await row(page, 'sesame').getByRole('button', {name: 'Readmit'}).click();
  await expect(row(page, 'sesame')).toContainText('In café');
  await page.reload();
  await expect((await journal(page, 'miso')).locator('.companions')).toContainText('Sesame');
  const kept = await page.evaluate(() => {
    const sim = (window as any).neko.sim, ids = sim.residents.map((r: any) => r.id);
    return {ids, affinity: sim.residents[0].affinity.sesame};
  });
  expect(kept.ids).toEqual(expect.arrayContaining(['miso', 'sesame']));
  expect(kept.affinity).toBeGreaterThan(.25);
});

test('cancel discards edits; order survives reload', async ({page}) => {
  await openResidents(page);
  await row(page, 'mochi').getByRole('button', {name: 'Edit'}).click();
  await dialog(page).getByLabel('Name').fill('Pudding');
  await dialog(page).getByRole('button', {name: 'Cancel'}).click();
  await expect(row(page, 'mochi')).toContainText('Mochi');
  await row(page, 'mochi').getByRole('button', {name: 'Move up'}).click();
  await page.reload();
  await openResidents(page);
  await expect(dialog(page).locator('[data-row]').nth(1)).toHaveAttribute('data-row', 'mochi');
  await expect(page.getByRole('option').nth(1)).toContainText('Mochi');
});

test('rename trims and rejects blank', async ({page}) => {
  await openResidents(page);
  await row(page, 'mochi').getByRole('button', {name: 'Edit'}).click();
  await dialog(page).getByLabel('Name').fill('   ');
  await dialog(page).getByRole('button', {name: 'Save'}).click();
  await expect(dialog(page)).toContainText("Name can't be empty.");
  await dialog(page).getByLabel('Name').fill('  Pudding  ');
  await dialog(page).getByLabel('Coat').selectOption('tuxedo');
  await dialog(page).getByRole('button', {name: 'Save'}).click();
  await expect(row(page, 'mochi')).toContainText('Pudding');
  await page.getByRole('button', {name: 'Close'}).click();
  await expect(page.getByRole('option', {name: 'Pudding'})).toBeVisible();
  await page.getByRole('option', {name: 'Pudding'}).click();
  await expect(page.locator('#name')).toHaveText('Pudding');
});

test('rename refuses a name another cat has', async ({page}) => {
  await openResidents(page);
  await row(page, 'sesame').getByRole('button', {name: 'Edit'}).click();
  await dialog(page).getByLabel('Name').fill('miso');
  await dialog(page).getByRole('button', {name: 'Save'}).click();
  await expect(dialog(page)).toContainText('Another cat is already called Miso.');
  await expect(row(page, 'sesame')).toContainText('Sesame');
});

test('last cat stays; followed cat leaving returns to overview', async ({page}) => {
  await page.getByRole('option', {name: 'Miso'}).click();
  await page.getByRole('button', {name: 'Follow'}).click();
  await openResidents(page);
  await row(page, 'miso').getByRole('button', {name: 'Send out'}).click();
  await expect(page.locator('#name')).toHaveText('Sesame');
  expect(await page.evaluate(() => (window as any).neko.state().following)).toBe(false);
  for (const id of ['sesame', 'mochi', 'olive']) await row(page, id).getByRole('button', {name: 'Send out'}).click();
  await expect(row(page, 'maple').getByRole('button', {name: 'Send out'})).toBeDisabled();
});

test('admit a new cat', async ({page}) => {
  await openResidents(page);
  await dialog(page).getByRole('button', {name: 'Admit a new cat'}).click();
  await expect(dialog(page).locator('[data-row]')).toHaveCount(6);
  await page.getByRole('button', {name: 'Close'}).click();
  await expect(page.getByRole('option')).toHaveCount(6);
  await expect.poll(() => page.evaluate(() => (window as any).neko.stage.stats().cats)).toBe(6);
});

test('storage unavailable is reported', async ({page}) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  await page.reload();
  await expect(page.getByText('Saving is unavailable — progress lasts until you close this tab.')).toBeVisible();
});

test('toys and tidy are reachable', async ({page}) => {
  await page.getByRole('button', {name: 'Toy'}).click();
  await expect(page.getByRole('status')).toContainText('toy');
  await page.getByRole('button', {name: 'Lure'}).click();
  await page.getByRole('button', {name: 'Tidy'}).click();
  await expect(page.getByRole('status')).toContainText('tid');
});

test('cats that leave free their graphics memory', async ({page}) => {
  const textures = () => page.evaluate(() => (window as any).neko.stage.memory().textures);
  await page.waitForTimeout(300);
  const before = await textures();
  await page.evaluate(() => { const n = (window as any).neko; for (const id of ['miso', 'sesame', 'mochi']) n.sim.leave(id); });
  await expect.poll(textures).toBe(before - 3);
});
