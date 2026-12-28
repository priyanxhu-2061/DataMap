// Visits made-up websites with the real extension.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { banner, form, MAIL, PAD, start, track } from './helper.mjs';

const PAGES = {
  'badshop.test': {
    '/': `<title>Bad shop</title>${form}<a href="/privacy">Privacy policy</a>${banner}<script>${track}trackers();
      const hide=()=>document.getElementById('cookie-bar').remove();yes.onclick=no.onclick=()=>{localStorage.done=1;hide()};if(localStorage.done)hide();
      const mail=document.querySelector('[name=email]');mail.oninput=async()=>{const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(mail.value)))].map(b=>b.toString(16).padStart(2,'0')).join('');
      navigator.sendBeacon('https://sslwidget.criteo.com/event',JSON.stringify({h}));fetch('https://a.klaviyo.com/api?data='+encodeURIComponent(btoa('{"m":"'+mail.value+'"}')),{mode:'no-cors'})};
      const pw=document.querySelector('[name=pw]');pw.oninput=()=>fetch('https://api.mixpanel.com/?p='+pw.value,{mode:'no-cors'})</script>`,
    '/privacy': `<title>Privacy</title><h1>Privacy policy</h1><p>We use Google Analytics.</p><p>${PAD}</p>`,
  },
  'goodshop.test': {
    '/': `<title>Good shop</title>${form}<link rel="stylesheet" href="https://fonts.googleapis.com/css"><a href="/privacy">Privacy policy</a>${banner}<script>${track}
      const hide=()=>document.getElementById('cookie-bar').remove();const go=()=>{if(localStorage.c==='yes')trackers();if(localStorage.c)hide()};yes.onclick=()=>{localStorage.c='yes';go()};no.onclick=()=>{localStorage.c='no';go()};go()</script>`,
    '/privacy': `<title>Privacy</title><h1>Privacy policy</h1><p>With your consent we use Google Analytics and Facebook.</p><p>${PAD}</p>`,
  },
  'slowshop.test': { '/': `<title>Slow shop</title>${form}<script>document.querySelector('form').onsubmit=(e)=>{e.preventDefault();fetch('https://api.hubspot.com/form',{method:'POST',mode:'no-cors',body:new URLSearchParams({email:document.querySelector('[name=email]').value})})}</script>` },
};

PAGES['newshop.test'] = {
  '/': `<title>New shop</title>${form}<a href="/privacy">Privacy policy</a><script>${track}load('https://www.google-analytics.com/g/collect?v=2');document.querySelector('[name=email]').onchange=(e)=>fetch('https://sslwidget.criteo.com/?e='+encodeURIComponent(e.target.value),{mode:'no-cors'})</script>`,
  '/privacy': `<title>Privacy</title><h1>Privacy policy</h1><p>We use Google Analytics to count visitors on every page of this shop. Write to <a href="mailto:privacy@newshop.test">us</a>.</p><p>${PAD}</p>`,
};

const { browser, worker, id, open, shot } = await start(test, PAGES);

test('a site that behaves badly', async () => {
  const { page, popup, sees, text } = await open('badshop.test');
  await sees(/2 tracking companies were contacted before you answered/);
  await page.locator('[name=pw]').pressSequentially('hunter2 secret words');
  await page.locator('[name=email]').pressSequentially(MAIL);
  await sees(/Your e-mail address was sent to Criteo \(advertising\) before you pressed a button/);
  await sees(/Your e-mail address was sent to Klaviyo \(marketing\) before you pressed a button/);
  if (process.env.SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/toast.png` }); }
  assert.match(await text(), /It was scrambled into a code/); assert.match(await text(), /It was encoded/);
  assert.doesNotMatch(await text(), /sent to Mixpanel/);
  await page.locator('#no').click();
  await sees(/Reload the page to see whether tracking stops/);
  await page.waitForTimeout(2100); await page.reload();
  await sees(/You rejected cookies, but 2 tracking companies are still contacted/);
  await popup.locator('#policy').click();
  await sees(/tracking companies not found in the privacy policy/);
  assert.match(await popup.locator('.findings').innerText(), /Meta/);
  const [file] = await Promise.all([popup.waitForEvent('download'), popup.locator('#save').click()]);
  const html = fs.readFileSync(await file.path(), 'utf8');
  assert.match(html, /Criteo/); assert.ok(!html.includes(MAIL) && !html.includes('hunter2'));
  await shot(popup, 'bad');
  // Passwords never reach DataMap's memory, and only your agreement is written to disk.
  const [mem, disk] = await worker.evaluate(async () => [JSON.stringify(await chrome.storage.session.get(null)), JSON.stringify(await chrome.storage.local.get(null))]);
  assert.ok(!mem.includes('hunter2')); assert.equal(disk, '{"on":true}');
});

test('a site that behaves well raises no alarm', async () => {
  const { page, popup, sees, text } = await open('goodshop.test');
  await sees(/No tracking companies seen before you answered/);
  await page.locator('#no').click(); await page.waitForTimeout(300); await page.reload();
  await sees(/After you rejected, no tracking companies were seen on 1 page/);
  await page.locator('[name=email]').pressSequentially(MAIL);
  await page.getByText('Send').click();
  await sees(/did not see your typed details go to another company/);
  assert.equal(await popup.locator('.findings .red, .findings .yellow').count(), 0, await text());
  await shot(popup, 'good');
});

test('after accepting, tracking is shown but not as a broken promise, and the policy names everyone', async () => {
  const { page, popup, sees } = await open('goodshop.test');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.locator('#yes').click();
  await sees(/3 other companies, 2 for tracking|2 other companies, 2 for tracking/);
  await popup.locator('#policy').click();
  await sees(/privacy policy names all 2 tracking companies/);
  assert.equal(await popup.locator('.findings .red').count(), 0);
});

test('details sent after a button are not called "before"', async () => {
  const { page, sees, text } = await open('slowshop.test');
  await page.locator('[name=email]').fill(MAIL);
  await page.getByText('Send').click();
  await sees(/Your e-mail address was sent to HubSpot \(marketing\)\./);
  assert.doesNotMatch(await text(), /before you pressed/);
});

test('leaving the site or closing the tab forgets everything about it', async () => {
  const { page, tab } = await open('slowshop.test');
  await page.locator('[name=email]').fill(MAIL);
  await page.waitForTimeout(600);
  const has = () => worker.evaluate(async (t) => JSON.stringify((await chrome.storage.session.get(null))[`tab${t}`] ?? null), tab);
  assert.ok((await has()).includes(MAIL));
  await page.goto('https://goodshop.test/'); await page.waitForTimeout(600);
  assert.ok(!(await has()).includes(MAIL));
  await page.close(); await new Promise((r) => setTimeout(r, 600));
  assert.equal(await has(), 'null');
});

test('history: off by default, then remembers, reports changes, compares, writes a request and forgets', async () => {
  const disk = () => worker.evaluate(async () => (await chrome.storage.local.get(null)).history ?? null);
  assert.equal(await disk(), null);
  const h = await browser.newPage();
  await h.setViewportSize({ width: 900, height: 1000 });
  await h.goto(`chrome-extension://${id}/history.html`);
  assert.match(await h.locator('#content').innerText(), /history is off, and nothing is stored/);
  await h.locator('#on').check(); await h.waitForTimeout(600);
  assert.deepEqual((await disk()).sites, {}); // sites opened before that are not added

  const one = await open('newshop.test');
  await one.page.locator('[name=email]').fill(MAIL); await one.page.locator('[name=email]').blur();
  await one.sees(/sent to Criteo/);
  await one.popup.locator('#policy').click(); await one.sees(/not found in the privacy policy/);
  await one.page.waitForTimeout(600);

  // The request finds the contact and the receiver. It is not stored.
  const req = await browser.newPage();
  await req.goto(`chrome-extension://${id}/request.html?site=newshop.test&tab=${one.tab}`);
  await req.locator('#found', { hasText: 'Found in the privacy policy' }).waitFor();
  assert.equal(await req.locator('#to').inputValue(), 'privacy@newshop.test');
  await req.locator('#name').fill('Ann Lee'); await req.locator('#account').fill('ann.private@test.example');
  assert.match(await req.locator('#text').inputValue(), /typed to: Criteo[\s\S]*Ann Lee$/);
  assert.match(await req.locator('#mail').getAttribute('href'), /^mailto:privacy@newshop\.test\?subject=/);
  await req.locator('#law').selectOption('gdpr'); assert.match(await req.locator('#text').inputValue(), /Article 17/);
  await shot(req, 'request');
  await one.page.close();

  let saved = await disk();
  assert.deepEqual(saved.sites['newshop.test'].tracking.sort(), ['Criteo', 'Google']);
  assert.ok(!JSON.stringify(saved).includes('ann.') && !JSON.stringify(saved).includes('/privacy'));

  PAGES['newshop.test']['/'] = PAGES['newshop.test']['/'].replaceAll("load('https://www.google", "load('https://connect.facebook.net/x.js');load('https://www.google");
  PAGES['newshop.test']['/privacy'] = PAGES['newshop.test']['/privacy'].replace('<p>We explain', '<p>We now share your visits with advertising companies around the world. We explain');
  const two = await open('newshop.test');
  await two.sees(/1 tracking company not seen on your earlier visits/);
  await two.popup.locator('#policy').click();
  await two.sees(/The privacy policy has changed since you compared it/); assert.match(await two.text(), /We now share your visits with advertising/);
  await two.popup.locator('#policy').click(); await two.sees(/The privacy policy has not changed/);
  await shot(two.popup, 'news');

  await open('goodshop.test'); await h.waitForTimeout(700); await h.reload();
  const text = await h.locator('#content').innerText();
  assert.match(text, /Criteo\s+e-mail address\s+newshop\.test/); assert.match(text, /tracking companies on goodshop\.test/);
  await shot(h, 'history');
  h.on('dialog', (d) => d.accept());
  await h.locator('#all').click(); await h.locator('#content', { hasText: 'Nothing yet' }).waitFor();
  await two.popup.locator('#policy').click(); await h.waitForTimeout(700);
  assert.deepEqual((await disk()).sites, {}); // open tabs do not bring it back
});
