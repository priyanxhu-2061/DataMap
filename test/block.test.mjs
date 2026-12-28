// Blocking, with the real extension.
import test from 'node:test';
import assert from 'node:assert/strict';
import { banner, form, MAIL, start } from './helper.mjs';
import { known, offRules, rulesFor } from '../extension/lib/block.js';
import { ALIASES } from '../extension/lib/companies.js';
import { findings } from '../extension/lib/findings.js';
import { compareSites, merge } from '../extension/lib/history.js';
import { addRequest, newState, otherCompany } from '../extension/lib/state.js';

test('rules leave useful services and own websites alone', () => {
  const [g, path] = rulesFor(['Google']);
  assert.ok(g.condition.requestDomains.includes('google-analytics.com') && !g.condition.requestDomains.some((d) => /gstatic|recaptcha|^google\.com|googletagmanager|youtube/.test(d)));
  assert.ok(g.condition.excludedInitiatorDomains.includes('youtube.com'));
  const re = new RegExp(path.condition.regexFilter);
  assert.ok(re.test('https://www.google.co.in/pagead/x') && !re.test('https://www.google.com/recaptcha/api.js') && !re.test('https://www.google.com/adsense-help'));
  assert.deepEqual(rulesFor(['Stripe']), []);
  assert.deepEqual(rulesFor(['tracker.example'])[0].condition.requestDomains, ['tracker.example']);
  assert.deepEqual(['x y', 'a/b', '*', 5, 'localhost'].filter(known), []);
  const all = rulesFor([...ALIASES.keys()]);
  assert.equal(new Set(all.map((r) => r.id)).size, all.length);
  assert.deepEqual(offRules([]), []); assert.deepEqual(offRules(['shop.example']).map((r) => r.action.type), ['allowAllRequests', 'allow']);
});

test('blocking does not make a site look better than it is', () => {
  const s = newState('shop.example', 1000), ga = otherCompany(s, 'https://www.google-analytics.com/g');
  s.bannerAt = 1100; addRequest(s, ga, 1200, true);
  s.choices.push({ choice: 'reject', at: 2000 }); s.pages.push(5000); addRequest(s, ga, 5100, true);
  const f = findings(s), t = (level) => f.filter((x) => x.level === level).map((x) => x.title).join('\n');
  assert.match(t('yellow'), /tried to contact 1 tracking company before you answered/); assert.match(t('yellow'), /You rejected cookies, but the site still tried/);
  assert.doesNotMatch(t('green'), /No tracking|After you rejected/); assert.equal(t('red'), '');
  const r = merge(undefined, s, 6000);
  assert.equal(r.reject, 'continues'); assert.equal(compareSites(r, r).rows[0].values[0], '1');
});

const load = (...u) => u.map((x) => `<script src="https://${x}"></script>`).join('');
const PAGES = {
  'shop.test': { '/': `<title>Shop</title>${form}${load('www.google-analytics.com/a.js', 'cdn.strange-cdn.test/a.js', 'js.stripe.com/v3', 'www.google.com/recaptcha/api.js', 'www.google.com/pagead/a.js')}<script>document.querySelector('[name=email]').onchange=(e)=>fetch('https://www.google-analytics.com/?e='+e.target.value,{mode:'no-cors'}).catch(()=>{})</script>` },
  'www.facebook.com': { '/': `<title>Facebook</title>${load('connect.facebook.net/own.js')}` },
  'blog.test': { '/': `<title>Blog</title>${load('connect.facebook.net/a.js', 'static.hotjar.com/h.js')}${banner}` },
};
const { browser, worker, id, open, shot, hits } = await start(test, PAGES);
const visit = async (page, url) => { hits.length = 0; await page.goto(url); await page.waitForTimeout(400); return new Set(hits); };

test('a request stopped by another extension is not reported as sent', async () => {
  const { sees, text } = await open('blog.test');
  await sees(/This site contacts 1 other company, 1 for tracking/);
  await sees(/Requests to 1 company were blocked\.\s+Hotjar/);
  assert.match(await text(), /1 tracking company was contacted before you answered/);
  assert.ok(!hits.includes('static.hotjar.com'));
});

test('a blocked company gets nothing, the rest works, and one site can be left out', async () => {
  const { page, popup, sees } = await open('shop.test');
  await sees(/3 other companies|4 other companies/);
  const company = (name) => popup.locator('details', { hasText: name }).first();
  await company('Google').locator('summary').click(); await company('Google').getByRole('button', { name: 'Block Google on all sites' }).click();
  await popup.locator('#changed', { hasText: 'Saved' }).waitFor();
  await company('strange-cdn.test').locator('summary').click();
  assert.match(await company('strange-cdn.test').innerText(), /parts of a site may stop working/);
  await company('strange-cdn.test').getByRole('button', { name: /^Block/ }).click();
  await popup.locator('#body', { hasText: 'My blocked companies (2)' }).waitFor();
  assert.equal(await company('Stripe').getByRole('button').count(), 0);

  let seen = await visit(page, 'https://shop.test/');
  assert.deepEqual([...seen].sort(), ['js.stripe.com', 'shop.test', 'www.google.com']); // reCAPTCHA still loads
  assert.equal(hits.filter((h) => h === 'www.google.com').length, 1); // the ads address did not
  await popup.locator('#reset').click(); await page.reload();
  await page.locator('[name=email]').fill(MAIL); await page.locator('[name=email]').blur();
  await sees(/The site tried to send your e-mail address to Google, but it was blocked/);
  await sees(/Requests to 2 companies were blocked/);
  assert.match(await popup.locator('.head').innerText(), /^This site contacts 2 other companies$/); // Google only for its security check
  await shot(popup, 'blocked');
  const [report] = await Promise.all([popup.waitForEvent('download'), popup.locator('#save').click()]);
  assert.doesNotMatch((await import('node:fs')).readFileSync(await report.path(), 'utf8'), /<button/);

  await popup.locator('#here').uncheck(); await popup.locator('#changed', { hasText: 'Saved' }).waitFor();
  seen = await visit(page, 'https://shop.test/');
  assert.ok(seen.has('www.google-analytics.com') && seen.has('cdn.strange-cdn.test'));
  await popup.locator('#here').check(); await popup.waitForTimeout(300);
  assert.ok(!(await visit(page, 'https://shop.test/')).has('www.google-analytics.com'));
});

test("a blocked company's own website keeps working, and the list can be changed", async () => {
  const { page, popup } = await open('blog.test');
  await popup.locator('#blockAll').click();
  await popup.locator('#changed', { hasText: 'Saved' }).waitFor();
  assert.ok(!(await visit(page, 'https://blog.test/')).has('connect.facebook.net'));
  assert.ok((await visit(page, 'https://www.facebook.com/')).has('connect.facebook.net'));
  const list = await browser.newPage();
  await list.goto(`chrome-extension://${id}/blocked.html`);
  await list.locator('td', { hasText: 'Meta' }).waitFor();
  await shot(list, 'blocklist');
  await list.locator('[data-company="Meta"]').click(); await list.locator('[data-company="Meta"]').waitFor({ state: 'detached' });
  assert.ok((await visit(page, 'https://blog.test/')).has('connect.facebook.net'));
  assert.deepEqual((await worker.evaluate(async () => (await chrome.storage.local.get('blocking')).blocking)), { companies: ['Google', 'strange-cdn.test', 'Hotjar'], off: [] });
});
