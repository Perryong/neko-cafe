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
