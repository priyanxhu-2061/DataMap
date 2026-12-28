import { body, CSS, report } from './lib/render.js';

const $ = (id) => document.getElementById(id);
$('css').textContent = CSS;
// ?tab= opens the same view in a normal tab.
const tabId = Number(new URLSearchParams(location.search).get('tab')) || (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;
const ask = (type) => chrome.runtime.sendMessage({ type, tabId });
let state, shown = '';

function show() {
  $('nav').hidden = !state;
  $('always').hidden = Boolean(state);
  $('site').textContent = state?.site ?? '';
  const html = state ? body(state) : '<p>Open a website, or reload this page, to see its map. DataMap cannot look at browser pages.</p>';
  if (html === shown) return;
  shown = html;
  const open = new Set([...document.querySelectorAll('details[open] summary')].map((s) => s.textContent));
  $('body').innerHTML = html; // all values are escaped in render.js
  for (const s of document.querySelectorAll('summary')) if (open.has(s.textContent)) s.parentElement.open = true;
}
const refresh = async () => { state = await ask('get'); show(); };
$('policy').onclick = async (e) => { e.target.disabled = true; e.target.textContent = 'Reading the policy…'; await ask('policy'); e.target.disabled = false; e.target.textContent = 'Compare with privacy policy'; refresh(); };
$('reload').onclick = () => chrome.tabs.reload(tabId);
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
