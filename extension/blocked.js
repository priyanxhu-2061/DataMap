import { whatIsBlocked } from './lib/block.js';
import { CSS, esc } from './lib/render.js';

const $ = (id) => document.getElementById(id);
$('css').textContent = CSS;
let b;
const send = async (m) => { b = (await chrome.runtime.sendMessage(m)) ?? b; show(); };
function show() {
  // All values are escaped.
  $('content').innerHTML = `${b.companies.length ? `<table><thead><tr><th>Company</th><th>What is blocked</th><th></th></tr></thead><tbody>${b.companies.map((c) => `<tr><td>${esc(c)}</td><td>${esc(whatIsBlocked(c))}</td><td><button data-company="${esc(c)}">Unblock</button></td></tr>`).join('')}</tbody></table>` : '<p>You have not blocked any company. Open a website, press the DataMap button and choose a company.</p>'}
${b.off.length ? `<h2>Sites without blocking</h2><table><tbody>${b.off.map((s) => `<tr><td>${esc(s)}</td><td><button data-site="${esc(s)}">Block here again</button></td></tr>`).join('')}</tbody></table>` : ''}`;
}
$('content').onclick = (e) => { const d = e.target.dataset; if (d?.company) send({ type: 'unblock', company: d.company }); else if (d?.site) send({ type: 'blockHere', site: d.site, on: true }); };
await send({ type: 'blocking' });
