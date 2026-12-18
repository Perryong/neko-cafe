import {expect, test, type Page} from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('canvas')).toBeVisible();
});

const pieceAt = (page: Page, id: string) => page.evaluate(i => (window as any).neko.stage.pieceAt(i), id);
const shift = (page: Page, id: string, dz: number) => page.evaluate(([i, d]) => {
  const n = (window as any).neko;
  return n.sim.arrange(n.sim.layout().map((p: any) => p.id === i ? {...p, z: p.z + d} : p));
}, [id, dz] as const);

test('furniture meshes follow the layout', async ({page}) => {
  for (const [id, dz] of [['sofa', .5], ['water', .5], ['litter', -.5]] as const) {
    const before = await pieceAt(page, id);
    expect(await shift(page, id, dz)).toBeNull();
    await expect.poll(async () => (await pieceAt(page, id)).z - before.z).toBeCloseTo(dz, 2);
  }
});

const bar = (page: Page) => page.getByRole('toolbar', {name: 'Rearrange'});
const layout = (page: Page) => page.evaluate(() => (window as any).neko.sim.layout());
const placement = async (page: Page, id: string) => (await layout(page)).find((p: any) => p.id === id);
const defaults = (page: Page) => page.evaluate(() => (window as any).neko.defaultLayout);
/** Page coordinates of a floor point. */
async function screen(page: Page, x: number, z: number) {
  const box = (await page.locator('canvas').boundingBox())!;
  const f = await page.evaluate(([a, b]) => (window as any).neko.stage.toScreen(a, b), [x, z]);
  return {x: box.x + f.x * box.width, y: box.y + f.y * box.height};
}
async function drag(page: Page, from: {x: number; z: number}, to: {x: number; z: number}) {
  const a = await screen(page, from.x, from.z), b = await screen(page, to.x, to.z);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(a.x + (b.x - a.x) * i / 8, a.y + (b.y - a.y) * i / 8);
  await page.mouse.up();
}
async function rearrange(page: Page) {
  await page.getByRole('button', {name: 'Rearrange'}).click();
  await expect(bar(page)).toBeVisible();
  await page.waitForTimeout(100);
}

test('rearrange pauses and shows the overhead bar', async ({page}) => {
  await rearrange(page);
  const s = await page.evaluate(() => (window as any).neko.state());
  expect(s).toMatchObject({paused: true, editing: true});
  await bar(page).getByRole('button', {name: 'Done'}).click();
  await expect(bar(page)).toBeHidden();
  expect(await page.evaluate(() => (window as any).neko.state())).toMatchObject({paused: false, editing: false});
});

test('dragging the sofa moves it on the grid', async ({page}) => {
  await rearrange(page);
  const sofa = await placement(page, 'sofa');
  await drag(page, sofa, {x: sofa.x, z: sofa.z + 1});
  const now = await placement(page, 'sofa');
  expect(now.z - sofa.z).toBeCloseTo(1, 9);
  expect(now.x).toBe(sofa.x);
});

test('a bad drop springs back with a reason', async ({page}) => {
  await rearrange(page);
  const stool = await placement(page, 'stool'), table = await placement(page, 'coffee-table');
  const before = await pieceAt(page, 'stool');
  await drag(page, stool, table);
  await expect(bar(page)).toContainText('The stool would overlap the coffee table.');
  expect(await placement(page, 'stool')).toEqual(stool);
  await expect.poll(async () => (await pieceAt(page, 'stool')).x).toBeCloseTo(before.x, 2);
});

test('rotate, undo and reset', async ({page}) => {
  await rearrange(page);
  const post = await placement(page, 'scratch-post');
  await page.mouse.click(...Object.values(await screen(page, post.x, post.z)) as [number, number]);
  await bar(page).getByRole('button', {name: 'Rotate'}).click();
  expect((await placement(page, 'scratch-post')).turn).toBe(1);
  await bar(page).getByRole('button', {name: 'Undo'}).click();
  expect((await placement(page, 'scratch-post')).turn).toBe(0);
  const palm = await placement(page, 'palm');
  await drag(page, palm, {x: palm.x, z: palm.z + 1});
  expect((await placement(page, 'palm')).z).not.toBe(palm.z);
  await bar(page).getByRole('button', {name: 'Reset layout'}).click();
  expect(await layout(page)).toEqual(await defaults(page));
});

test('cancel restores the room; done keeps it across a reload', async ({page}) => {
  await rearrange(page);
  const palm = await placement(page, 'palm');
  await drag(page, palm, {x: palm.x, z: palm.z + 1});
  await bar(page).getByRole('button', {name: 'Cancel'}).click();
  expect(await layout(page)).toEqual(await defaults(page));
  await rearrange(page);
  await drag(page, palm, {x: palm.x, z: palm.z + 1});
  await page.keyboard.press('Enter');
  await expect(bar(page)).toBeHidden();
  await page.reload();
  expect((await placement(page, 'palm')).z).toBeCloseTo(palm.z + 1, 9);
});

test('space does not resume while rearranging', async ({page}) => {
  await rearrange(page);
  await page.keyboard.press('Space');
  expect((await page.evaluate(() => (window as any).neko.state())).paused).toBe(true);
  await page.keyboard.press('Escape');
  await expect(bar(page)).toBeHidden();
});

test('a pointer held while entering rearrange does not break cat taps', async ({page}) => {
  const canvas = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(canvas.x + 30, canvas.y + 30);
  await page.mouse.down();
  await page.keyboard.press('e');
  await page.mouse.up();
  await bar(page).getByRole('button', {name: 'Done'}).click();
  const spot = await screen(page, -2.5, .2);
  await page.mouse.click(spot.x, spot.y);
  await expect(page.locator('#feedback')).toContainText('wanders over');
});
