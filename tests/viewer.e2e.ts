import {expect, test, type Page} from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('canvas')).toBeVisible();
});

const viewer = (page: Page) => page.getByRole('dialog', {name: 'Motion viewer'});
const vstate = (page: Page) => page.evaluate(() => (window as any).neko.viewer.state());
async function open(page: Page, clip = 'jump-up') {
  await page.getByRole('button', {name: 'Motion viewer'}).click();
  await expect(viewer(page)).toBeVisible();
  await viewer(page).getByLabel('Clip').selectOption(clip);
  if ((await vstate(page)).playing) await viewer(page).getByRole('button', {name: 'Pause'}).click();
}

test('step a jump forward and back to the same pose', async ({page}) => {
  await open(page);
  const next = viewer(page).getByRole('button', {name: 'Next frame'}), prev = viewer(page).getByRole('button', {name: 'Previous frame'});
  for (let i = 0; i < 10; i++) await next.click();
  const at = await vstate(page);
  expect(at.playing).toBe(false);
  for (let i = 0; i < 5; i++) await next.click();
  expect((await vstate(page)).pose).not.toBe(at.pose);
  for (let i = 0; i < 5; i++) await prev.click();
  expect(await vstate(page)).toEqual(at);
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  expect(await vstate(page)).toEqual(at);
});

test('scrubber and overlays', async ({page}) => {
  await open(page, 'walk');
  const scrub = viewer(page).getByLabel('Frame');
  const max = await scrub.getAttribute('max');
  await scrub.fill(max!);
  const total = Number(max) + 1;
  await expect(viewer(page).locator('.readout')).toHaveText(`${total} / ${total}`);
  await viewer(page).getByLabel('Paw contacts').check();
  await expect(viewer(page).locator('.legend')).toContainText('FL');
  await viewer(page).getByLabel('Shoulder and hip paths').check();
  await viewer(page).getByLabel('Hind-leg joints').check();
  await expect(viewer(page).locator('.angles')).toContainText('°');
  await viewer(page).getByLabel('Clip').selectOption('crossing');
  await expect(viewer(page).getByLabel('Hind-leg joints')).toBeDisabled();
});

test('viewer restores café state', async ({page}) => {
  await page.getByRole('option', {name: 'Olive'}).click();
  await page.getByRole('button', {name: 'Follow'}).click();
  await page.getByRole('button', {name: 'Pause'}).click();
  await page.getByRole('button', {name: 'Motion viewer'}).click();
  const t0 = await page.evaluate(() => (window as any).neko.sim.time);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).neko.sim.time)).toBe(t0);
  await page.keyboard.press('Escape');
  await expect(viewer(page)).toBeHidden();
  expect(await page.evaluate(() => (window as any).neko.state())).toMatchObject({selected: (await page.evaluate(() => (window as any).neko.sim.cats.find((c: any) => c.name === 'Olive').id)), following: true, paused: true});

  await page.getByRole('button', {name: 'Resume'}).click();
  await page.getByRole('button', {name: 'Motion viewer'}).click();
  const t1 = await page.evaluate(() => (window as any).neko.sim.time);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).neko.sim.time)).toBe(t1);
  await viewer(page).getByRole('button', {name: 'Back to café'}).click();
  expect((await page.evaluate(() => (window as any).neko.state())).paused).toBe(false);
  await expect.poll(() => page.evaluate(() => (window as any).neko.sim.time)).toBeGreaterThan(t1);
  expect(await page.evaluate(() => (window as any).neko.viewer)).toBeUndefined();
});

test('switching clips does not pile up graphics memory', async ({page}) => {
  await open(page, 'walk');
  await viewer(page).getByLabel('Shoulder and hip paths').check();
  await viewer(page).getByLabel('Paw contacts').check();
  const cycle = async () => {
    for (const clip of ['walk', 'turn', 'crossing', 'jump-up', 'jump-down', 'grooming']) {
      await viewer(page).getByLabel('Clip').selectOption(clip);
      await page.waitForTimeout(60);
    }
    return (await vstate(page)).memory.geometries;
  };
  const first = await cycle();
  expect(await cycle()).toBe(first);
});
