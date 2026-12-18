import {expect, test, type Page} from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('canvas')).toBeVisible();
});

const room = (page: Page) => page.getByRole('dialog', {name: 'Room'});
const env = (page: Page) => page.evaluate(() => {
  const e = (window as any).neko.sim.env;
  return {time: e.time, hour: e.hour, weather: e.weather, lights: e.lights};
});

test('room settings change the world and persist', async ({page}) => {
  await page.getByRole('button', {name: 'Room'}).click();
  await room(page).getByLabel('Manual').check();
  await room(page).getByLabel('Hour').fill('12');
  await room(page).getByLabel('Weather').selectOption('rainy');
  await room(page).getByLabel('Lights').uncheck();
  expect(await env(page)).toEqual({time: 'manual', hour: 12, weather: 'rainy', lights: false});
  await room(page).getByRole('button', {name: 'Close'}).click();
  await expect(page.locator('#clock')).toHaveText('12:00 · Rainy');
  await page.reload();
  expect(await env(page)).toEqual({time: 'manual', hour: 12, weather: 'rainy', lights: false});
  await expect(page.locator('#clock')).toHaveText('12:00 · Rainy');
});

test('each preset is observable with audio muted', async ({page}) => {
  await page.getByRole('button', {name: 'Mute'}).click();
  const looks: string[] = [];
  for (const weather of ['clear', 'cloudy', 'rainy', 'stormy']) {
    await page.evaluate(w => Object.assign((window as any).neko.sim.env, {time: 'manual', hour: 12, weather: w}), weather);
    await page.waitForTimeout(150);
    const look = await page.evaluate(() => { const {flash, ...rest} = (window as any).neko.stage.look(); return rest; });
    looks.push(JSON.stringify(look));
  }
  expect(new Set(looks).size).toBe(4);
  await page.evaluate(() => (window as any).neko.sim.env.strike());
  await expect.poll(() => page.evaluate(() => (window as any).neko.stage.look().flash), {timeout: 300}).toBeGreaterThan(0);
});

test('mute persists and audio waits for a gesture', async ({page}) => {
  expect(await page.evaluate(() => (window as any).neko.audio.state())).toBe('none');
  await page.getByRole('button', {name: 'Mute'}).click();
  await page.reload();
  await expect(page.getByRole('button', {name: 'Unmute'})).toBeVisible();
  await page.locator('canvas').click({position: {x: 20, y: 20}});
  expect(await page.evaluate(() => (window as any).neko.audio.state())).toBe('none');
  await page.getByRole('button', {name: 'Unmute'}).click();
  await expect.poll(() => page.evaluate(() => (window as any).neko.audio.state())).toBe('running');
});

test('quiet cats setting reaches the simulation', async ({page}) => {
  await page.getByRole('button', {name: 'Room'}).click();
  await room(page).getByLabel('Quiet cats').check();
  expect(await page.evaluate(() => (window as any).neko.sim.quiet)).toBe(true);
  await page.reload();
  expect(await page.evaluate(() => (window as any).neko.sim.quiet)).toBe(true);
});

test('keys inside the Room dialog stay in the dialog', async ({page}) => {
  await page.getByRole('button', {name: 'Room'}).click();
  await room(page).getByLabel('Weather').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('KeyV');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => (window as any).neko.state())).toMatchObject({paused: false, following: false});
});

const sound = (page: Page) => page.evaluate(() => (window as any).neko.audio.state());

test('sound stops while paused or in the viewer', async ({page}) => {
  await page.evaluate(() => Object.assign((window as any).neko.sim.env, {time: 'manual', hour: 12, weather: 'stormy'}));
  await page.locator('canvas').click({position: {x: 20, y: 20}});
  await expect.poll(() => sound(page)).toBe('running');
  await page.getByRole('button', {name: 'Pause'}).click();
  await expect.poll(() => sound(page)).toBe('suspended');
  await page.getByRole('button', {name: 'Resume'}).click();
  await expect.poll(() => sound(page)).toBe('running');
  await page.getByRole('button', {name: 'Motion viewer'}).click();
  await expect.poll(() => sound(page)).toBe('suspended');
  await page.getByRole('dialog', {name: 'Motion viewer'}).getByRole('button', {name: 'Back to café'}).click();
  await expect.poll(() => sound(page)).toBe('running');
  await page.getByRole('button', {name: 'Mute'}).click();
  await page.getByRole('button', {name: 'Motion viewer'}).click();
  await page.getByRole('dialog', {name: 'Motion viewer'}).getByRole('button', {name: 'Back to café'}).click();
  await expect.poll(() => sound(page)).toBe('suspended');
});

test('mute icon shows the muted state', async ({page}) => {
  await expect(page.locator('#mute svg.lucide-volume-2')).toHaveCount(1);
  await page.getByRole('button', {name: 'Mute'}).click();
  await expect(page.locator('#mute svg.lucide-volume-x')).toHaveCount(1);
  await expect(page.locator('#mute svg.lucide-volume-2')).toHaveCount(0);
  await page.getByRole('button', {name: 'Unmute'}).click();
  await expect(page.locator('#mute svg.lucide-volume-2')).toHaveCount(1);
});

test('accelerated day keeps its hour across a reload', async ({page}) => {
  await page.getByRole('button', {name: 'Room'}).click();
  await room(page).getByLabel('Manual').check();
  await room(page).getByLabel('Hour').fill('8');
  await room(page).getByLabel('Accelerated day').check();
  await room(page).getByRole('button', {name: 'Close'}).click();
  await expect.poll(() => env(page).then(e => e.hour), {timeout: 10_000}).toBeGreaterThan(8.1);
  await page.reload();
  const after = await env(page);
  expect(after.time).toBe('accelerated');
  expect(after.hour).toBeGreaterThan(8.1);
});

test('dragging the hour saves once', async ({page}) => {
  await page.getByRole('button', {name: 'Room'}).click();
  await room(page).getByLabel('Manual').check();
  await page.evaluate(() => {
    const w = window as any; w.saves = 0;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) { if (k === 'neko-cafe/save') w.saves++; return set.call(this, k, v); };
  });
  await room(page).getByLabel('Hour').evaluate((el: HTMLInputElement) => {
    for (const v of ['9', '10', '11', '12', '13']) { el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }
  });
  expect(await page.evaluate(() => (window as any).saves)).toBe(0);
  expect((await env(page)).hour).toBe(13);
  await room(page).getByLabel('Hour').evaluate((el: HTMLInputElement) => el.dispatchEvent(new Event('change', {bubbles: true})));
  expect(await page.evaluate(() => (window as any).saves)).toBe(1);
});

test('a first click while paused starts sound on resume', async ({page}) => {
  await page.evaluate(() => Object.assign((window as any).neko.sim.env, {time: 'manual', hour: 12, weather: 'stormy'}));
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', {name: 'Resume'})).toBeVisible();
  // The Space press is itself the first gesture: sound may be set up, but stays silent while paused.
  expect(await sound(page)).not.toBe('running');
  await page.getByRole('button', {name: 'Resume'}).click();
  await expect.poll(() => sound(page)).toBe('running');
});
