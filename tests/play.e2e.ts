import {expect, test, type Page} from '@playwright/test';

const state = (page: Page) => page.evaluate(() => (window as any).neko.state());
const cats = (page: Page) => page.evaluate(() => (window as any).neko.sim.cats.map((c: any) => ({...c})));

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
});

test('five residents in roster and in camera; selection and actions give feedback', async ({page}) => {
  await expect(page.getByRole('option')).toHaveCount(5);
  const inView = await page.evaluate(() => (window as any).neko.stage.visible());
  expect(inView).toBe(5);
  await page.getByRole('option', {name: 'Mochi'}).click();
  await expect(page.locator('#name')).toHaveText('Mochi');
  await page.getByRole('button', {name: 'Pet'}).click();
  await expect(page.getByRole('status')).toContainText('Mochi');
  await page.getByRole('button', {name: 'Treat'}).click();
  await expect(page.getByRole('status')).toContainText('biscuits');
  await page.getByRole('button', {name: 'Follow'}).click();
  expect((await state(page)).following).toBe(true);
  await page.getByRole('button', {name: 'Reset view'}).click();
  expect((await state(page)).following).toBe(false);
});

test('pause freezes the world while camera and roster stay usable', async ({page}) => {
  await page.getByRole('button', {name: 'Pause'}).click();
  const before = await cats(page);
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, {steps: 8}); await page.mouse.up();
  await page.getByRole('option', {name: 'Olive'}).click();
  await expect(page.locator('#name')).toHaveText('Olive');
  await page.waitForTimeout(800);
  expect(await cats(page)).toEqual(before);
  await page.getByRole('button', {name: 'Resume'}).click();
  await page.waitForTimeout(500);
  expect(await cats(page)).not.toEqual(before);
});

test('a drag on the canvas never issues a move command', async ({page}) => {
  await page.getByRole('button', {name: 'Pause'}).click();
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .7);
  await page.mouse.down(); await page.mouse.move(box.x + box.width * .3, box.y + box.height * .7, {steps: 8}); await page.mouse.up();
  await expect(page.getByRole('status')).toHaveText('');
});

test('tapping the floor sends the selected cat there', async ({page}) => {
  const box = (await page.locator('canvas').boundingBox())!;
  const p = await page.evaluate(() => (window as any).neko.stage.toScreen(1.5, 2.6));
  await page.locator('canvas').tap({position: {x: p.x * box.width, y: p.y * box.height}}).catch(() =>
    page.locator('canvas').click({position: {x: p.x * box.width, y: p.y * box.height}}));
  await expect(page.getByRole('status')).toContainText('wanders over');
});

test('steering keys while paused leave the world untouched', async ({page}) => {
  await page.getByRole('option', {name: 'Olive'}).click();
  await page.getByRole('button', {name: 'Pause'}).click();
  const before = await cats(page);
  await page.locator('canvas').focus();
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(300); await page.keyboard.up('ArrowUp');
  expect(await cats(page)).toEqual(before);
});

test('selecting while paused shows the cat\'s real activity', async ({page}) => {
  await page.getByRole('button', {name: 'Pause'}).click();
  await page.getByRole('option', {name: 'Olive'}).click();
  await expect(page.locator('#doing')).toHaveText('Perched');
});

test('run, jump, follow keys and slow time are reachable', async ({page}) => {
  await page.getByRole('option', {name: 'Mochi'}).click();
  await page.getByRole('button', {name: 'Run'}).click();
  await expect(page.getByRole('status')).toContainText('dashes');
  await page.locator('canvas').focus();
  await page.keyboard.press('KeyV');
  expect((await state(page)).following).toBe(true);
  await page.keyboard.press('KeyJ');
  await expect(page.getByRole('status')).toContainText('hops');
  await page.getByRole('button', {name: /Speed/}).click();
  expect((await state(page)).speed).toBe(.5);
  await page.getByRole('button', {name: /Speed/}).click();
  expect((await state(page)).speed).toBe(.25);
});
