import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#demo .maxi-content')).toBeVisible();
});
test.afterEach(() => expect(errors).toEqual([]));

const content = page => page.locator('#demo .maxi-content');

test('the hero editor is live, and the HTML output follows it', async ({ page }) => {
  await expect(page.locator('#demo .maxi-toolbar')).toBeVisible();
  await content(page).locator('h2').click();
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await page.getByRole('tab', { name: 'HTML output' }).click();
  await expect(page.locator('#html-output')).toContainText("<h2>Write, don't wrestle the editor!</h2>");
  await expect(page.locator('#panel-editor')).toBeHidden();
});

test('the slash menu and Markdown shortcuts work in the demo', async ({ page }) => {
  await content(page).locator('blockquote p').click();
  // Cursor at the very end of the quote
  await page.evaluate(() => {
    const p = document.querySelector('#demo .maxi-content blockquote p');
    getSelection().selectAllChildren(p);
    getSelection().collapseToEnd();
  });
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/');
  await expect(page.locator('.maxi-slash')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('## Heading');
  await expect(content(page).locator('h2', { hasText: 'Heading' })).toHaveCount(1);
});

test('theme toggle switches the page, the editor and the screenshots', async ({ page }) => {
  const start = await page.evaluate(() => document.documentElement.dataset.theme);
  const other = start === 'dark' ? 'light' : 'dark';
  await page.click('#themeToggle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', other);
  await expect(page.locator('#demo .maxi')).toHaveAttribute('data-maxi-theme', other);
  await expect(page.locator('img[data-shot="table"]')).toHaveAttribute('src', `/assets/shots/table-${other}.webp`);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', other);
});

test('accent swatches change the editor accent', async ({ page }) => {
  await page.getByRole('button', { name: 'Rose' }).click();
  await expect(page.getByRole('button', { name: 'Rose' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('#demo .maxi').evaluate(el => el.style.getPropertyValue('--maxi-accent'))).toBe('#e11d48');
});

test('integration tabs work with the mouse and the keyboard', async ({ page }) => {
  await page.getByRole('tab', { name: 'React' }).click();
  await expect(page.locator('#p-react')).toBeVisible();
  await expect(page.locator('#p-react')).toContainText("from 'maxi-editor/react'");
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Vue' })).toBeFocused();
  await expect(page.locator('#p-vue')).toBeVisible();
  await expect(page.locator('#p-react')).toBeHidden();
  await page.keyboard.press('End');
  await expect(page.locator('#p-js')).toBeVisible();
});

test('copy button copies the install command', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('[data-copy]').click();
  await expect(page.locator('#toast')).toHaveText('Copied: npm install maxi-editor');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm install maxi-editor');
});

test('every screenshot exists in both themes', async ({ page, request }) => {
  const shots = await page.locator('[data-shot]').evaluateAll(imgs => imgs.map(i => i.dataset.shot));
  for (const shot of shots) for (const theme of ['light', 'dark']) {
    expect((await request.get(`/assets/shots/${shot}-${theme}.webp`)).status(), `${shot}-${theme}`).toBe(200);
  }
});

test('tooling files are not published, and unknown pages get the 404 page', async ({ request }) => {
  for (const path of ['/package.json', '/wrangler.jsonc', '/playwright.config.js', '/tests/site.spec.js']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  const missing = await request.get('/nope');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('Page not found');
});

for (const theme of ['light', 'dark']) {
  test(`passes axe in the ${theme} theme`, async ({ page }) => {
    await page.evaluate(t => { localStorage.setItem('maxi-site-theme', t); }, theme);
    await page.reload();
    await expect(page.locator('#demo .maxi-content')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(content(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('docs links go to the docs site, worked out from this address', async ({ page }) => {
  // Locally (npm run dev on 127.0.0.1:8151), the docs' own dev server
  const hrefs = await page.locator('[data-docs]').evaluateAll(as => as.map(a => a.href));
  expect(hrefs.length).toBeGreaterThan(5);
  for (const href of hrefs) expect(href).toMatch(/^http:\/\/127\.0\.0\.1:8150\//);
  await expect(page.locator('a[data-docs="/frameworks#vue"]').first()).toHaveAttribute('href', 'http://127.0.0.1:8150/frameworks#vue');

  const cases = {
    'maxi-editor.acme.workers.dev': 'https://maxi-editor-docs.acme.workers.dev',
    'a1b2c3d4-maxi-editor.acme.workers.dev': 'https://maxi-editor-docs.acme.workers.dev', // preview URL
    'maxieditor.dev': 'https://docs.maxieditor.dev',
    'www.maxieditor.dev': 'https://docs.maxieditor.dev',
    'localhost': 'http://127.0.0.1:8150'
  };
  for (const [hostname, docs] of Object.entries(cases)) {
    expect(await page.evaluate(h => window.maxiSite.docsUrlFor({ hostname: h }), hostname), hostname).toBe(docs);
  }
});

test('without JavaScript, docs links go to the guides on GitHub', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  const hrefs = await page.locator('[data-docs]').evaluateAll(as => as.map(a => a.getAttribute('href')));
  for (const href of hrefs) expect(href).toMatch(/^https:\/\/github\.com\/Williamug\/maxi-editor/);
  await context.close();
});
