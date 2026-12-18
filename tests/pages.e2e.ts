import {readFileSync, statSync} from 'node:fs';
import {extname, join, resolve} from 'node:path';
import {expect, test} from '@playwright/test';

// GitHub Pages serves the café from a sub-path: https://perryong.github.io/neko-cafe/
const SITE = 'https://perryong.github.io/neko-cafe/';
const dist = resolve('dist');
const types: Record<string, string> = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'};

test('the built page links nothing from the site root and carries a link preview', () => {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  expect(html).not.toMatch(/(src|href)="\//);
  expect(html).toContain('<link rel="icon"');
  expect(html).toMatch(/<meta name="description" content="[^"]+"/);
  expect(html).toMatch(/<meta property="og:title" content="[^"]+"/);
  expect(html).toMatch(/<meta property="og:description" content="[^"]+"/);
  expect(html).toContain(`<meta property="og:url" content="${SITE}"`);
});

test('the café plays from a sub-path and offers the offline copy', async ({context, page}) => {
  const missing: string[] = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    const path = url.pathname.startsWith('/neko-cafe/') && join(dist, decodeURIComponent(url.pathname.slice('/neko-cafe/'.length)) || 'index.html');
    if (url.host === 'pages.test' && path && statSync(path, {throwIfNoEntry: false})?.isFile())
      return route.fulfill({body: readFileSync(path), contentType: types[extname(path)] ?? 'application/octet-stream'});
    missing.push(url.href);
    return route.fulfill({status: 404, body: ''});
  });
  await page.goto('http://pages.test/neko-cafe/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('button', {name: 'Pet'}).click();
  await expect(page.locator('#feedback')).toContainText('leans into your hand');
  const link = page.getByRole('link', {name: 'Download offline copy'});
  await expect(link).toHaveAttribute('href', 'neko-cafe.html');
  await expect(link).toHaveAttribute('download', '');
  expect(await page.evaluate(() => fetch('neko-cafe.html').then(r => r.status))).toBe(200);
  expect(missing).toEqual([]);
});
