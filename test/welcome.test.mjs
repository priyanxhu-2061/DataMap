// Nothing may be read before the user agrees, or after they switch DataMap off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { banner, form, MAIL, start } from './helper.mjs';

const PAGES = { 'shop.test': { '/': `<title>Shop</title>${form}<script src="https://www.google-analytics.com/a.js"></script>${banner}` } };
const { browser, worker, id, open, shot, hits } = await start(test, PAGES, false);
const memory = () => worker.evaluate(async () => ({ session: await chrome.storage.session.get(null), local: await chrome.storage.local.get(null), rules: (await chrome.declarativeNetRequest.getDynamicRules()).length }));
const use = async (page) => { await page.locator('[name=email]').fill(MAIL); await page.locator('[name=email]').blur(); await page.locator('#no').click(); await page.waitForTimeout(700); };
const badge = (tab) => worker.evaluate((t) => chrome.action.getBadgeText({ tabId: t }), tab);

test('it asks first, reads nothing until you agree, and stops when switched off', async () => {
  for (let i = 0; i < 40 && !browser.pages().some((p) => p.url().endsWith('/welcome.html')); i++) await new Promise((ok) => setTimeout(ok, 100));
  const welcome = browser.pages().find((p) => p.url().endsWith('/welcome.html'));
  assert.ok(welcome, 'the welcome page opens after the installation');
  await welcome.locator('#yes').waitFor(); await welcome.setViewportSize({ width: 900, height: 900 });
  await shot(welcome, 'welcome');

  const { page, sees, popup, tab } = await open('shop.test');
  await use(page); await sees(/DataMap is off/);
  assert.deepEqual(await memory(), { session: {}, local: {}, rules: 0 });
  await welcome.locator('#no').click(); await welcome.locator('#status', { hasText: 'It reads nothing' }).waitFor();
  await page.reload(); await use(page);
  assert.deepEqual(await memory(), { session: {}, local: { on: false }, rules: 0 });
  assert.equal(await badge(tab), '');

  await welcome.locator('#yes').click(); await welcome.locator('#off').waitFor();
  await page.reload(); await use(page);
  await sees(/This site contacts 1 other company/);
  assert.equal(await badge(tab), '1');
  await popup.locator('#blockAll').click(); await popup.locator('#changed', { hasText: 'Saved' }).waitFor();
  assert.ok((await memory()).rules > 0);

  await welcome.locator('#off').click(); await welcome.locator('#yes').waitFor();
  await use(page); // the page is still open from before
  hits.length = 0; await page.reload(); await use(page);
  const after = await memory();
  assert.deepEqual([after.session, after.rules, after.local.on], [{}, 0, false]);
  assert.ok(hits.includes('www.google-analytics.com')); assert.equal(await badge(tab), '');
  assert.deepEqual(after.local.blocking.companies, ['Google']); // your choice is kept for later
});
