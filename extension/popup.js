import { body, CSS, report } from './lib/render.js';

const $ = (id) => document.getElementById(id);
$('css').textContent = CSS;
// ?tab= opens the same view in a normal tab.
const tabId = Number(new URLSearchParams(location.search).get('tab')) || (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;
const ask = (type) => chrome.runtime.sendMessage({ type, tabId });
let state, block, off, shown = '';

function show() {
  $('nav').hidden = !state;
  $('always').hidden = Boolean(state);
  $('site').textContent = state?.site ?? '';
  const html = state ? body(state, block) : off ? '<p><b>DataMap is off.</b> It reads nothing until you switch it on.</p><p><a href="welcome.html" target="_blank">See what it reads, and switch it on</a></p>' : '<p>Open a website, or reload this page, to see its map. DataMap cannot look at browser pages.</p>';
  if (html === shown) return;
  shown = html;
  const open = new Set([...document.querySelectorAll('details[open] summary')].map((s) => s.textContent));
  $('body').innerHTML = html; // all values are escaped in render.js
  for (const s of document.querySelectorAll('summary')) if (open.has(s.textContent)) s.parentElement.open = true;
}
const refresh = async () => { const r = await ask('get'); state = r?.state; block = r?.block; off = r?.off; show(); };
async function change(m) {
  $('changed').hidden = true;
  const ok = await chrome.runtime.sendMessage({ tabId, ...m });
  $('changed').textContent = ok ? 'Saved. Reload the page to apply it.' : 'This could not be saved. Please try again.';
  $('changed').hidden = false;
  refresh();
}
$('body').addEventListener('click', (e) => {
  const d = e.target.dataset;
  if (d?.block) change({ type: 'block', companies: [d.block] });
  else if (d?.unblock) change({ type: 'unblock', company: d.unblock });
  else if (d?.all) change({ type: 'block', companies: JSON.parse(d.all) });
});
$('body').addEventListener('change', (e) => { if (e.target.id === 'here') change({ type: 'blockHere', site: state.site, on: e.target.checked }); });
$('policy').onclick = async (e) => { e.target.disabled = true; e.target.textContent = 'Reading the policy…'; await ask('policy'); e.target.disabled = false; e.target.textContent = 'Compare with privacy policy'; refresh(); };
$('reload').onclick = () => { $('changed').hidden = true; chrome.tabs.reload(tabId); };
$('reset').onclick = async () => { await ask('reset'); refresh(); };
$('history').onclick = () => chrome.tabs.create({ url: 'history.html' });
$('request').onclick = () => chrome.tabs.create({ url: `request.html?site=${encodeURIComponent(state.site)}&tab=${tabId}` });
$('save').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([report(state, Date.now())], { type: 'text/html' }));
  a.download = `datamap-${state.site}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
await refresh();
setInterval(refresh, 1000);
