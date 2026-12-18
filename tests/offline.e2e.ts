import {execSync} from 'node:child_process';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expect, test} from '@playwright/test';

const file = resolve('dist/neko-cafe.html');
const newest = (dir: string): number => Math.max(...readdirSync(dir, {withFileTypes: true}).map(e =>
  e.isDirectory() ? newest(join(dir, e.name)) : statSync(join(dir, e.name)).mtimeMs));

test.beforeAll(() => {
  let built = 0;
  try { built = statSync(file).mtimeMs; } catch { /* not built yet */ }
  if (built < newest('src')) execSync('npm run build:offline', {stdio: 'inherit'});
});

test('offline file plays with network blocked', async ({context, page}) => {
  test.setTimeout(120_000);
  const failed: string[] = [];
  await context.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  page.on('requestfailed', r => failed.push(r.url()));
  await page.goto(pathToFileURL(file).href);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('listbox', {name: 'Residents in the café'}).getByRole('option')).toHaveCount(5);
  await page.getByRole('button', {name: 'Pet'}).click();
  await expect(page.locator('#feedback')).toContainText('leans into your hand');
  expect(failed).toEqual([]);
});

test('inlined code opens no html comments', () => {
  const html = readFileSync(file, 'utf8');
  // The file starts with one comment holding the license notices; nothing after it may open another.
  const body = html.slice(html.indexOf('-->') + 3);
  expect(body).not.toContain('<!--');
});
