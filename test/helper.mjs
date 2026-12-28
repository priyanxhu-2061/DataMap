// Loads the real extension in Chromium. Every address on the internet leads to the small server
// in this file, so nothing leaves this computer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const EXT = path.resolve(import.meta.dirname, '../extension');
export const MAIL = 'ann.lee@test.example';
export const PAD = 'We explain how we handle personal data on this website. '.repeat(40);

export const banner = `<div id="cookie-bar" style="position:fixed;bottom:0;left:0;right:0;height:80px;background:#eee">We use cookies. <button id="yes">Accept all</button> <button id="no">Reject all</button></div>`;
export const form = `<form action="/thanks" method="post"><input name="email" type="email"><input name="pw" type="password"><input name="card" autocomplete="cc-number"><button>Send</button></form>`;
export const track = `const load=(u)=>{const s=document.createElement('script');s.src=u;document.head.append(s)};const trackers=()=>{load('https://www.google-analytics.com/g/collect?v=2');load('https://connect.facebook.net/en/fbevents.js')};`;

export async function start(test, PAGES, agree = true) {
  PAGES['warm-up.test'] = { '/': '<title>Warm up</title>' };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'datamap-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${dir}/k`, '-out', `${dir}/c`, '-days', '2', '-subj', '/CN=test'], { stdio: 'ignore' });
  const hits = [];
  const server = https.createServer({ key: fs.readFileSync(`${dir}/k`), cert: fs.readFileSync(`${dir}/c`) }, (q, r) => {
    hits.push(q.headers.host);
    const page = PAGES[q.headers.host]?.[q.url];
    r.writeHead(200, { 'content-type': page || q.url === '/thanks' ? 'text/html' : 'text/javascript', 'access-control-allow-origin': '*' });
    r.end(page ?? (q.url === '/thanks' ? 'Thanks' : ''));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  // Another extension that blocks something, like the ad blocker many people have.
  const other = path.join(dir, 'other');
  fs.mkdirSync(other);
  fs.writeFileSync(`${other}/manifest.json`, JSON.stringify({ manifest_version: 3, name: 'other', version: '1', permissions: ['declarativeNetRequest'], declarative_net_request: { rule_resources: [{ id: 'r', enabled: true, path: 'r.json' }] } }));
  fs.writeFileSync(`${other}/r.json`, JSON.stringify([{ id: 1, action: { type: 'block' }, condition: { requestDomains: ['hotjar.com'] } }]));
  const list = [EXT, other].join(',');
  const browser = await chromium.launchPersistentContext(path.join(dir, 'profile'), {
    channel: 'chromium', headless: true, ignoreHTTPSErrors: true, acceptDownloads: true,
    args: [`--disable-extensions-except=${list}`, `--load-extension=${list}`, `--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`, '--no-proxy-server', '--ignore-certificate-errors'],
  });
  const mine = (w) => w.url().endsWith('/background.js');
  let worker;
  while (!(worker = browser.serviceWorkers().find(mine))) await new Promise((ok) => setTimeout(ok, 100));
  const id = new URL(worker.url()).host;
  if (agree) {
    const p = await browser.newPage();
    await p.goto(`chrome-extension://${id}/welcome.html`);
    await p.locator('#yes').click(); await p.locator('#off').waitFor(); await p.close();
  }
  // Chrome starts to pass on requests a moment after the extension is installed.
  if (agree) { const p = await browser.newPage(); for (let i = 0; i < 20; i++) { await p.goto('https://warm-up.test/'); if (await worker.evaluate(async () => Object.values(await chrome.storage.session.get(null)).some((t) => t.state?.complete))) break; await p.waitForTimeout(400); } await p.close(); }
  test.after(async () => { await browser.close(); server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  async function open(site) {
    const page = await browser.newPage();
    await page.goto(`https://${site}/`);
    const tab = await worker.evaluate(async (s) => (await chrome.tabs.query({})).filter((t) => t.url?.includes(s)).at(-1).id, site);
    const popup = await browser.newPage();
    await popup.setViewportSize({ width: 400, height: 900 });
    await popup.goto(`chrome-extension://${id}/popup.html?tab=${tab}`);
    await page.bringToFront();
    const text = () => popup.locator('#body').innerText();
    const sees = async (re, more = '') => { for (let i = 0; i < 40; i++) { if (re.test(await text())) return; await page.waitForTimeout(150); } assert.match(await text(), re, more); };
    return { page, popup, text, sees, tab };
  }
  const shot = async (popup, name) => { if (process.env.SHOTS) await popup.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
  return { browser, worker, id, open, shot, hits };
}
