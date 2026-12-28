import test from 'node:test';
import assert from 'node:assert/strict';
import { baselineOf, compareSites, merge, receivers, trim } from '../extension/lib/history.js';
import { contactsIn, letter, mailto } from '../extension/lib/letter.js';
import { changesSince, sentences, textOf } from '../extension/lib/policy.js';
import { findings } from '../extension/lib/findings.js';
import { addRequest, newState, otherCompany } from '../extension/lib/state.js';

const visit = (s, url, at) => addRequest(s, otherCompany(s, url), at);
const GA = 'https://www.google-analytics.com/g?u=ann@test.example', FB = 'https://connect.facebook.net/x.js', FONT = 'https://fonts.gstatic.com/a';

test('visits add up, and only names are kept', () => {
  const a = newState('shop.example', 1000);
  visit(a, GA, 1100); a.bannerAt = 1200;
  a.sent.push({ company: 'Google', domain: 'google-analytics.com', kind: 'email', how: 'readable', where: 'address', at: 1300, before: false });
  let r = merge(undefined, a, 2000); r = merge(r, a, 2100);
  assert.equal(r.visits, 1); assert.deepEqual(r.before, ['Google']);
  const b = newState('shop.example', 5000);
  visit(b, FB, 5100); b.choices.push({ choice: 'reject', at: 5200 }); b.pages.push(6000); visit(b, FB, 9000);
  r = merge(r, b, 9100);
  assert.deepEqual([r.visits, r.first, r.last, r.tracking, r.reject], [2, 1000, 9100, ['Google', 'Meta'], 'continues']);
  assert.ok(!JSON.stringify(r).includes('ann@') && !JSON.stringify(r).includes('/g?'));
  assert.deepEqual(receivers({ x: r, y: { ...r, site: 'other.example' } }), [{ company: 'Google', kinds: ['email'], sites: ['shop.example', 'other.example'] }]);
});

test('new tracking companies are reported, but not on a first visit', () => {
  const first = newState('shop.example', 1000); visit(first, GA, 1100);
  const s = newState('shop.example', 5000); visit(s, GA, 5100); visit(s, FB, 5100); visit(s, FONT, 5100);
  const news = () => findings(s).filter((f) => /earlier visits/.test(f.title));
  s.baseline = baselineOf(undefined); assert.equal(news().length, 0);
  s.baseline = baselineOf(merge(undefined, first, 2000));
  assert.equal(news()[0].title, '1 tracking company not seen on your earlier visits.'); assert.match(news()[0].detail, /^Meta\./);
});

test('changes in a policy are found, small layout changes are not', () => {
  const p = (x) => sentences(textOf(`<div><p>We collect your name and address to send you the things you order. ${x}</p><p>Contact us.</p></div>`));
  const old = [...p('We never share your data with any advertising company at all.').keys()];
  const same = changesSince(old, sentences(textOf('<section>\n<b>We collect</b> your name and address to send you the things you order.\n<p>We never share your data with any advertising company at all.</p></section>')));
  assert.deepEqual(same, { added: [], removed: 0 });
  const now = changesSince(old, p('We may share your data with selected advertising companies.'));
  assert.deepEqual(now, { added: ['We may share your data with selected advertising companies'], removed: 1 });
});

test('comparison counts, and does not call a site safe', () => {
  const a = newState('a.example', 1); visit(a, GA, 2); visit(a, FB, 2); visit(a, FONT, 2);
  const b = newState('b.example', 1); visit(b, GA, 2);
  const c = compareSites(merge(undefined, a, 3), merge(undefined, b, 3));
  assert.match(c.verdict, /fewer tracking companies on b\.example \(1\) than on a\.example \(2\)/);
  assert.deepEqual(c.common, ['Google']);
  assert.deepEqual(c.rows.find((r) => r.name === 'After you rejected').values, ['Not tested', 'Not tested']);
});

test('the oldest sites go first when there are too many', () => {
  const kept = trim(Object.fromEntries(Array.from({ length: 503 }, (_, i) => [`s${i}`, { site: `s${i}`, last: i }])));
  assert.equal(Object.keys(kept).length, 500); assert.ok(!kept.s0 && kept.s502);
});

test('the best privacy contact is chosen, and strangers are left out', () => {
  const t = 'Mail hello@shop.example, privacy@shop.example or dpo@lawfirm.example.org. logo@2x.png someone@other.net noreply@shop.example';
  assert.deepEqual(contactsIn(t.replaceAll('shop.example', 'shop-x.com').replace('lawfirm.example.org', 'lawfirm.org'), 'shop-x.com'), ['privacy@shop-x.com', 'dpo@lawfirm.org', 'hello@shop-x.com']);
  assert.deepEqual(contactsIn('write to someone@other.net', 'shop-x.com'), []);
});

test('the letter names a law only when asked to', () => {
  const l = letter({ site: 'shop.example', name: 'Ann Lee', account: 'ann@test.example', receivers: ['Criteo'] });
  assert.ok(!/GDPR|CCPA|Article|section/.test(l.body)); assert.match(l.body, /typed to: Criteo\./); assert.match(l.body, /Ann Lee$/);
  assert.match(letter({ site: 'x', law: 'gdpr' }).body, /Article 17 of the GDPR/); assert.match(letter({ site: 'x' }).body, /\[your name\]/);
  const m = mailto('a@b.example?cc=evil@x.example&x', l);
  assert.equal(new URL(m).searchParams.get('cc'), null); assert.match(m, /^mailto:a@b\.example%3Fcc/);
});
