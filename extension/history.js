import { CATEGORIES, isTracking } from './lib/companies.js';
import { KIND, list } from './lib/findings.js';
import { compareSites, receivers } from './lib/history.js';
import { CSS, esc } from './lib/render.js';

const $ = (id) => document.getElementById(id);
$('css').textContent = CSS;
const ask = (m) => chrome.runtime.sendMessage(m);
const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const what = (kinds) => list(kinds.map((k) => KIND[k].replace(/^your /, '')));
let history, pair = [];

function compareHtml(sites) {
  const [a, b] = pair.map((s) => history.sites[s]);
  const c = compareSites(a, b);
  return `<p><b>${esc(c.verdict)}</b> The numbers depend on which pages you opened and what you clicked.</p><table><thead><tr><th></th><th>${esc(a.site)}</th><th>${esc(b.site)}</th></tr></thead><tbody>${c.rows.map((r) => `<tr><th>${esc(r.name)}</th>${r.values.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>${c.common.length ? `<p>On both sites: ${esc(list(c.common))}. These companies may be able to connect your visits.</p>` : ''}`;
}
function show() {
  $('on').checked = history.on;
  const sites = Object.values(history.sites).sort((a, b) => b.last - a.last), got = receivers(history.sites);
  $('wipe').hidden = !sites.length;
  if (!sites.length) { $('content').innerHTML = `<p>${history.on ? 'Nothing yet. Visit a few websites, then come back.' : 'The history is off, and nothing is stored.'}</p>`; return; }
  const names = sites.map((s) => s.site);
  pair = pair.filter((s) => names.includes(s));
  if (pair.length < 2) pair = names.slice(0, 2);
  const select = (i) => `<select id="pick${i}" aria-label="Site ${i + 1}">${names.map((n) => `<option${n === pair[i] ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  // All values are escaped.
  $('content').innerHTML = `<h2>Who got your details</h2>${got.length ? `<table><thead><tr><th>Company</th><th>What</th><th>From</th></tr></thead><tbody>${got.map((g) => `<tr><td>${esc(g.company)}</td><td>${esc(what(g.kinds))}</td><td>${esc(g.sites.join(', '))}</td></tr>`).join('')}</tbody></table>` : '<p>DataMap has not seen your typed details go to another company on these sites.</p>'}
${names.length > 1 ? `<h2>Compare two sites</h2><div class="two">${select(0)}${select(1)}</div>${compareHtml(sites)}` : ''}
<h2>Sites</h2>${sites.map((r) => `<details data-site="${esc(r.site)}"><summary>${esc(r.site)} <small>${r.tracking.length} tracking, last visit ${day(r.last)}</small></summary>
<p>${Object.keys(r.companies).length ? Object.entries(r.companies).sort(([, a], [, b]) => b.some(isTracking) - a.some(isTracking)).map(([c, k]) => `${esc(c)} <small>${esc(k.map((x) => CATEGORIES[x]?.name ?? x).join(', '))}</small>`).join('') : 'No other companies seen.'}</p>
<div class="row"><a class="button" href="request.html?site=${encodeURIComponent(r.site)}">Ask to delete my data</a><button class="danger" data-forget="${esc(r.site)}">Delete from history</button></div></details>`).join('')}`;
  for (const i of [0, 1]) $(`pick${i}`)?.addEventListener('change', (e) => { pair[i] = e.target.value; show(); });
}
$('on').onchange = async (e) => { history = await ask({ type: 'historyOn', on: e.target.checked }); show(); };
$('content').onclick = async (e) => { const site = e.target.dataset?.forget; if (site) { history = await ask({ type: 'forget', site }); show(); } };
$('all').onclick = async () => { if (confirm('Delete the whole history? This cannot be undone.')) { history = await ask({ type: 'forget' }); show(); } };
history = await ask({ type: 'history' });
show();
