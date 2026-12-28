import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ALIASES, CATEGORIES, lookup } from '../extension/lib/companies.js';
import { findIn, md5, needlesFor, textsOf } from '../extension/lib/needles.js';
import { comparePolicy, textOf } from '../extension/lib/policy.js';
import { addRequest, addSent, newState, otherCompany, pressedBetween } from '../extension/lib/state.js';
import { findings, headline } from '../extension/lib/findings.js';
import { body, report } from '../extension/lib/render.js';

const state = () => newState('shop.example', 1000);
const visit = (s, url, at) => { const w = otherCompany(s, url); if (w) addRequest(s, w, at); return w; };
const titles = (s, level) => findings(s).filter((f) => f.level === level).map((f) => f.title);
const GA = 'https://www.google-analytics.com/g/collect?v=2', FB = 'https://connect.facebook.net/en/fbevents.js';

test('addresses are matched to companies', () => {
  const at = (u) => { const x = lookup(new URL(u).hostname, new URL(u).pathname); return `${x.company} ${x.cat}`; };
  assert.equal(at('https://region1.google-analytics.com/g'), 'Google analytics');
  assert.equal(at('https://www.google.co.in/pagead/1p'), 'Google ads');
  assert.equal(at('https://www.google.com/recaptcha/api.js'), 'Google security');
  assert.equal(at('https://www.facebook.com/tr/?id=1'), 'Meta ads');
  assert.equal(at('https://www.facebook.com/plugins/like.php'), 'Meta social');
  assert.equal(at('https://notcriteo.com/'), 'notcriteo.com unknown');
  assert.equal(at('https://cdn.maker.co.uk/'), 'maker.co.uk unknown');
  assert.ok(ALIASES.size > 100);
  for (const c of Object.values(CATEGORIES)) assert.ok(c.name && c.about);
});

test("the site itself and its owner's services are not other companies", () => {
  const s = state();
  assert.equal(otherCompany(s, 'https://cdn.shop.example/a.js'), null);
  assert.equal(otherCompany(newState('facebook.com', 0), 'https://static.xx.fbcdn.net/a.js'), null);
  assert.equal(otherCompany(s, 'data:text/plain,x'), null);
});

test('md5 is right for every length and for other alphabets', () => {
  for (let i = 0; i < 150; i++) { const v = `${'ü'.repeat(i % 5)}${'नम'.repeat(i % 3)}${'x'.repeat(i)}`; assert.equal(md5(v), createHash('md5').update(v).digest('hex')); }
});

test('typed details are found in many forms, and only then', async () => {
  const mail = 'Ann.Lee+shop@Test.example', n = await needlesFor('email', mail);
  const look = (url, b) => findIn(textsOf(url, b), n);
  const h = (a, v) => createHash(a).update(v).digest('hex');
  assert.deepEqual(look(`https://x.example/?e=${encodeURIComponent(mail)}`), { how: 'readable', where: 'address' });
  assert.equal(look(`https://x.example/?u=${encodeURIComponent(`https://shop.example/?e=${encodeURIComponent(mail)}`)}`).how, 'readable');
  assert.deepEqual(look('https://x.example/', `{"a":"${mail.replace('@', '\\u0040')}"}`), { how: 'readable', where: 'content' });
  for (const a of ['md5', 'sha1', 'sha256']) { assert.equal(look(`https://x.example/?h=${h(a, mail.toLowerCase())}`).how, 'scrambled'); assert.equal(look(`https://x.example/?h=${h(a, mail).toUpperCase()}`).how, 'scrambled'); }
  for (const pad of ['', 'a', 'ab']) assert.equal(look('https://x.example/', encodeURIComponent(Buffer.from(`${pad}${mail}|more`).toString('base64'))).how, 'encoded');
  assert.equal(look('https://x.example/?e=other%40test.example&x=100%'), null);
  const p = await needlesFor('phone', '+49 170 1234567');
  assert.ok(findIn(textsOf('https://x.example/?p=491701234567'), p));
  assert.ok(findIn(textsOf(`https://x.example/?p=${h('sha256', '+491701234567')}`), p));
});

test('tracking before the answer, and after a rejection', () => {
  const s = state();
  visit(s, GA, 1100); s.bannerAt = 1500;
  assert.match(titles(s, 'red')[0], /^1 tracking company was contacted before you answered/);
  s.choices.push({ choice: 'reject', at: 5000 });
  visit(s, FB, 6000); // already on its way
  assert.ok(titles(s, 'grey').some((t) => /Reload the page/.test(t)));
  s.pages.push(9000);
  assert.ok(titles(s, 'green').some((t) => /After you rejected, no tracking companies were seen on 1 page/.test(t)));
  visit(s, FB, 9500);
  assert.ok(titles(s, 'red').some((t) => /You rejected cookies, but 1 tracking company is still contacted/.test(t)));
  s.choices.push({ choice: 'accept', at: 9900 });
  assert.ok(!findings(s).some((f) => /rejected/.test(f.title)));
});

test('a page that was not seen from the start gets no good news', () => {
  const s = state(); s.bannerAt = 1100;
  assert.equal(titles(s, 'green').length, 1);
  s.complete = false;
  assert.equal(titles(s, 'green').length, 0);
  assert.match(titles(s, 'grey')[0], /Reload it/);
});

test('a request marked "no consent" is not reported as full tracking', () => {
  const s = state();
  s.bannerAt = 1000; visit(s, `${GA}&gcs=G100`, 1100);
  assert.equal(titles(s, 'red').length, 0);
  assert.match(titles(s, 'yellow')[0], /Google was contacted in a limited way/);
  visit(s, GA, 1200);
  assert.equal(titles(s, 'red').length, 1);
});

test('fonts, payments and the cookie question itself are not tracking', () => {
  const s = state(); s.bannerAt = 1000;
  for (const u of ['https://fonts.gstatic.com/a', 'https://js.stripe.com/v3', 'https://cdn.cookielaw.org/x.js', 'https://unknown.example.org/']) visit(s, u, 1100);
  assert.equal(titles(s, 'red').length, 0);
  assert.equal(headline(s), 'This site contacts 4 other companies');
});

test('"before you pressed a button" needs proof', () => {
  const s = state(); s.presses = [2000];
  assert.equal(pressedBetween(s, 1500, 2100), true);
  assert.equal(pressedBetween(s, 1500, 1900), false);
  assert.equal(pressedBetween(s, 2500, 2600), false);
  visit(s, FB, 1900);
  const x = { company: 'Meta', domain: 'facebook.net', kind: 'email', how: 'scrambled', where: 'content', at: 2100, before: false };
  assert.equal(addSent(s, x), true); assert.equal(addSent(s, { ...x }), false); assert.equal(addSent(s, { ...x, before: true }), true);
  assert.equal(titles(s, 'red')[0], 'Your e-mail address was sent to Meta (advertising) before you pressed a button.');
});

test('company names are found in a policy, but not inside other words', () => {
  const text = textOf('<style>Criteo</style><h1>Privacy</h1><p>We use Google&nbsp;Analytics and Facebook&#39;s pixel. Snap to it, index, heap of data. AdRollers.</p><script>Hotjar</script>');
  assert.deepEqual(comparePolicy(text, ['Google', 'Meta', 'Criteo', 'Hotjar', 'X', 'Heap', 'AdRoll', 'track-er.example']), { Google: true, Meta: true, Criteo: false, Hotjar: false, X: false, Heap: false, AdRoll: false, 'track-er.example': false });
  assert.equal(comparePolicy('We share data with X Corp.', ['X']).X, true);
});

test('policy results are worded with care', () => {
  const s = state(); visit(s, GA, 1100); visit(s, FB, 1100);
  s.policy = { named: { Google: true, Meta: false } };
  assert.ok(titles(s, 'yellow').some((t) => t === '1 tracking company not found in the privacy policy.'));
  s.policy = { named: { Google: true } };
  assert.ok(!titles(s, 'green').some((t) => /privacy policy/.test(t)));
  assert.ok(titles(s, 'grey').some((t) => /Meta appeared after/.test(t)));
});

test('the report holds no typed values or page addresses, escapes text and never says safe', () => {
  const s = newState('<img src=x>', 1000);
  visit(s, 'https://evil.example.net/secret-path?user=ann@test.example', 1100);
  s.companies['<script>1</script>'] = { ads: { domains: ['<b>'], count: 1, seen: [[1, 0]] } };
  const html = report(s, 0);
  assert.ok(!/ann@test|secret-path|<script>|<img|<b>\W*,/.test(html));
  assert.match(html, /does not mean that a site is safe/);
  assert.match(body(state()), /No other companies seen yet/);
});
