// Makes the pictures for the Chrome Web Store from the real extension and a made-up shop.
// Run: node store/make-images.mjs
import fs from 'node:fs';
import path from 'node:path';
import { start } from '../test/helper.mjs';

const OUT = path.join(import.meta.dirname, 'images'), SITE = 'fernleaf.example', OTHER = 'paperboat.example';
const load = (...u) => u.map((x) => `load('https://${x}')`).join(';');
const JS = `const load=(u)=>{const s=document.createElement('script');s.src=u;document.head.append(s)};`;
const leaf = (c, r) => `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="${c}"/><g fill="#2f5d46" transform="rotate(${r} 50 60)"><path d="M50 88Q20 60 50 16Q80 60 50 88"/><path d="M50 88Q12 80 14 44Q44 50 50 88M50 88Q88 80 86 44Q56 50 50 88" opacity=".75"/></g><path d="M34 80h32l-5 18H39z" fill="#c46f45"/></svg>`;
const shop = (name, extra, bar) => `<!DOCTYPE html><title>${name}</title><style>body{margin:0;font:16px/1.5 Georgia,serif;color:#23302a;background:#fffdf8}header{display:flex;justify-content:space-between;padding:22px 48px;font-size:22px}main{padding:8px 48px;width:760px}h1{font-size:38px;line-height:1.15;margin:12px 0 18px}.p{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.p svg{width:100%;border-radius:8px;display:block}form{margin:22px 0;display:flex;gap:10px;align-items:center}input{font:inherit;padding:9px 12px;width:280px;border:1px solid #9aa59e;border-radius:6px}button{font:inherit;padding:9px 16px;border:0;border-radius:6px;background:#2f5d46;color:#fff}#cookie-bar{position:fixed;left:0;right:0;bottom:0;padding:18px 48px;background:#23302a;color:#fff}#cookie-bar button{background:#fffdf8;color:#23302a;margin-left:10px}</style>
<header><b>${name}</b></header><main><h1>Plants that forgive you</h1><div class="p"><div>${leaf('#e7eee2', 0)}Fern, 18.00</div><div>${leaf('#f3e6d6', 12)}Calathea, 24.00</div><div>${leaf('#e2e9ee', -10)}Peperomia, 12.00</div></div><form onsubmit="return false"><input type="email" name="email" placeholder="Your e-mail address"><button>Get news</button></form></main>
${bar ? '<div id="cookie-bar">We use cookies. <button id="yes">Accept all</button><button id="no">Reject all</button></div>' : ''}<script>${JS}${extra}</script>`;
const PAGES = {
  [SITE]: { '/': shop('Fernleaf', `${load('www.google-analytics.com/a.js', 'connect.facebook.net/a.js', 'static.criteo.net/a.js', 'js.stripe.com/v3', 'fonts.gstatic.com/a')};document.querySelector('input').onchange=(e)=>fetch('https://sslwidget.criteo.com/?e='+encodeURIComponent(e.target.value),{mode:'no-cors'}).catch(()=>{});if(sessionStorage.no)document.querySelector('#cookie-bar').remove();else document.querySelector('#no').onclick=()=>{sessionStorage.no=1;document.querySelector('#cookie-bar').remove()}`, true) },
  [OTHER]: { '/': shop('Paperboat', load('www.google-analytics.com/a.js', 'js.stripe.com/v3'), false) },
};
let done;
const { browser, id, open } = await start({ after: (f) => { done = f; } }, PAGES);
const uri = (b) => `data:image/png;base64,${b.toString('base64')}`;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function picture(name, title, sub, back, front, w = 400) {
  const p = await browser.newPage();
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.setContent(`<style>*{box-sizing:border-box}body{margin:0;width:1280px;height:800px;overflow:hidden;background:#1f4d3f;color:#fff;font-family:system-ui,sans-serif;position:relative}h1{font-size:36px;line-height:1.15;margin:0;padding:30px 48px 0}p{font-size:19px;margin:8px 0 0;padding:0 48px;color:#dfe9e3}.w{position:absolute;left:48px;right:48px;top:140px;bottom:0;border-radius:12px 12px 0 0;overflow:hidden;background:#fff}.w>img{width:1184px;display:block}.f{position:absolute;right:72px;top:160px;width:${w}px;height:640px;overflow:hidden;border-radius:10px 10px 0 0;box-shadow:0 8px 40px #0007;background:#f8f8f5}.f img{width:100%;display:block}</style><h1>${title}</h1><p>${sub}</p><div class="w"><img src="${uri(back)}"></div>${front ? `<div class="f"><img src="${uri(front)}"></div>` : ''}`);
  await p.waitForTimeout(150);
  await p.screenshot({ path: `${OUT}/${name}.png` }); await p.close();
}
const small = async (page) => { await page.setViewportSize({ width: 1184, height: 660 }); };
const pop = (p) => p.screenshot({ fullPage: true });

const { page, popup, sees } = await open(SITE);
await small(page); await sees(/before you answered/); await sleep(500);
await picture('1-map', 'See which companies a website contacts', 'Every line is a company that your browser sent something to. The shop in these pictures is made up.', await page.screenshot(), await pop(popup));

await page.locator('input').fill('ann@mail.example'); await page.locator('input').blur();
await sees(/sent to Criteo/); await sleep(700);
await picture('2-form-warning', 'Get a warning when a form passes on your details', 'Also when you have not pressed a button yet.', await page.screenshot(), null);

await page.locator('#no').click(); await sleep(2500); await page.reload(); await sleep(2500); await page.reload();
await sees(/after you rejected|You rejected/i); await sleep(500);
await picture('3-reject-test', 'Check whether “Reject all” really works', 'Reject cookies, reload the page, and see whether tracking goes on.', await page.screenshot(), await pop(popup));

const h = await browser.newPage(); await h.goto(`chrome-extension://${id}/history.html`); await h.locator('#on').check(); await sleep(300);
await popup.locator('#blockAll').click(); await popup.locator('#changed', { hasText: 'Saved' }).waitFor();
await popup.locator('#reset').click(); await page.reload(); await sees(/were blocked/); await sleep(600);
await picture('4-blocking', 'Block the companies you do not want', 'On all sites, with a switch for a site that needs them.', await page.screenshot(), await pop(popup));

await open(OTHER); await sleep(800); await h.reload(); await h.setViewportSize({ width: 1184, height: 660 }); await h.locator('h2', { hasText: 'Compare' }).waitFor();
await h.evaluate(() => scrollTo(0, document.querySelector('.two').previousElementSibling.offsetTop - 24)); await sleep(200);
await picture('5-compare', 'Compare two sites', 'Your history is off until you switch it on, and it stays on your computer.', await h.screenshot(), null);

// Tiles without small text, as the store asks.
async function tile(name, w, h2, scale) {
  const p = await browser.newPage(); await p.setViewportSize({ width: w, height: h2 });
  const [cx, cy] = [w * 0.68, h2 / 2], pts = [[-1.25, -0.75], [-1.45, 0.45], [0.95, -0.95], [1.3, 0.1], [0.75, 0.95], [-0.4, 1.05]].map(([x, y]) => [cx + x * 88 * scale, cy + y * 88 * scale]);
  await p.setContent(`<style>body{margin:0;background:#1f4d3f}svg{display:block}text{font:700 ${40 * scale}px system-ui,sans-serif;fill:#fff}</style><svg width="${w}" height="${h2}">${pts.map(([x, y], i) => `<path d="M${cx} ${cy}L${x} ${y}" stroke="${i === 3 ? '#f08a7e' : '#f0c063'}" stroke-width="${6 * scale}"${i === 4 ? ` stroke-dasharray="${12 * scale} ${14 * scale}"` : ''}/><circle cx="${x}" cy="${y}" r="${13 * scale}" fill="${i === 3 ? '#f08a7e' : '#f0c063'}"/>`).join('')}<circle cx="${cx}" cy="${cy}" r="${36 * scale}" fill="#fff"/><text x="${w * 0.06}" y="${cy + 14 * scale}">DataMap</text></svg>`);
  await p.screenshot({ path: `${OUT}/${name}.png` }); await p.close();
}
await tile('small-promo-440x280', 440, 280, 0.8); await tile('marquee-1400x560', 1400, 560, 2);
await done();
console.log(fs.readdirSync(OUT).join('\n'));
process.exit(0);
