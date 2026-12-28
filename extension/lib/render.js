// Draws the map, the findings and the list of companies. Used by the popup and the saved report.
import { CATEGORIES } from './companies.js';
import { canBlock, isHidden, riskOf } from './block.js';
import { catsOf, findings, headline, LIMITS, tracks, used } from './findings.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLOR = { red: '#b3261e', orange: '#b26a00', grey: '#6b7570', green: '#17693f' };
const LEVEL = { red: 'Problem', yellow: 'Check', green: 'Good', grey: 'Note' };

const colorOf = (state, c) => (!state.companies[c] ? 'green' : state.sent.some((s) => s.company === c) ? 'red' : tracks(state, c) ? 'orange' : 'grey');
export function sorted(state) {
  const order = ['red', 'orange', 'grey', 'green'];
  const count = (c) => Object.values(state.companies[c] ?? state.blocked[c]).reduce((n, s) => n + s.count, 0);
  return used(state).sort((a, b) => order.indexOf(colorOf(state, a)) - order.indexOf(colorOf(state, b)) || count(b) - count(a));
}

export function map(state) {
  const all = sorted(state), shown = all.slice(0, 12);
  if (!shown.length) return '';
  const rows = Math.ceil(shown.length / 2), W = 380, H = Math.max(120, rows * 34 + 20), cx = W / 2, cy = H / 2;
  const short = (s) => (s.length > 17 ? `${s.slice(0, 16)}…` : s);
  const nodes = shown.map((c, i) => {
    const left = i % 2 === 0, onSide = left ? rows : Math.floor(shown.length / 2);
    const y = cy + ((i >> 1) - (onSide - 1) / 2) * 34, x = left ? 118 : W - 118, k = colorOf(state, c);
    return `<path d="M${cx} ${cy} C${(cx + x) / 2} ${cy} ${(cx + x) / 2} ${y} ${x} ${y}" fill="none" stroke="${COLOR[k]}" stroke-width="${k === 'red' ? 3 : 1.5}"${k === 'grey' ? ' stroke-dasharray="3 3"' : k === 'green' ? ' stroke-dasharray="8 26"' : ''}/><circle cx="${x}" cy="${y}" r="5" fill="${COLOR[k]}"/><text x="${left ? x - 10 : x + 10}" y="${y + 4}" text-anchor="${left ? 'end' : 'start'}">${esc(short(c))}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of the companies this site contacts">${nodes.join('')}<circle cx="${cx}" cy="${cy}" r="25" fill="#1f4d3f"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" class="you">You</text></svg>
<p class="legend"><span class="red">● got your details</span> <span class="orange">● tracking</span> <span class="grey">● other</span>${Object.keys(state.blocked).length ? ' <span class="green">● blocked</span>' : ''}${all.length > 12 ? ` · ${all.length - 12} more in the list` : ''}</p>`;
}

// block: { companies, off } adds the buttons. The saved report has none.
function service(state, c, k) {
  const sent = state.companies[c]?.[k], stopped = state.blocked[c]?.[k], n = (s) => `${s.count} ${s.count === 1 ? 'request' : 'requests'}`;
  return `<p>${esc(CATEGORIES[k].about)}<small>${esc([...new Set([...(sent?.domains ?? []), ...(stopped?.domains ?? [])])].join(', '))}, ${[sent && n(sent), stopped && `${n(stopped)} blocked`].filter(Boolean).join(', ')}</small></p>`;
}
function blockButton(state, c, block) {
  if (block.companies.includes(c)) return `<p><button data-unblock="${esc(c)}">Unblock ${esc(c)}</button></p>`;
  const cats = catsOf(state, c);
  return canBlock(cats) ? `<p>${esc(riskOf(cats))}</p><p><button data-block="${esc(c)}">Block ${esc(c)} on all sites</button></p>` : '';
}
function blocking(state, block) {
  const open = sorted(state).filter((c) => !block.companies.includes(c) && catsOf(state, c).some(isHidden));
  if (!open.length && !block.companies.length) return '';
  return `<section class="blocking"><h3>Blocking</h3>${block.companies.length ? `<label><input type="checkbox" id="here"${block.off ? '' : ' checked'}> Block my chosen companies on this site</label><small>If something on this site does not work, switch this off.</small>` : ''}
${open.length ? `<p><button id="blockAll" data-all="${esc(JSON.stringify(open))}">Block ${open.length === 1 ? open.map(esc)[0] : `these ${open.length} companies`} everywhere</button><small>${esc(open.join(', '))}</small></p>` : ''}${block.companies.length ? `<p><a href="blocked.html" target="_blank">My blocked companies (${block.companies.length})</a></p>` : ''}</section>`;
}

export function body(state, block) {
  const f = findings(state);
  return `<h2 class="head">${esc(headline(state))}</h2>${map(state)}
${f.length ? `<ul class="findings">${f.map((x) => `<li class="${x.level}"><b>${LEVEL[x.level]}</b><div>${esc(x.title)}${x.detail ? `<small>${esc(x.detail)}</small>` : ''}</div></li>`).join('')}</ul>` : ''}
${sorted(state).length ? `<h3>Companies</h3><div class="companies">${sorted(state).map((c) => `<details><summary><span class="${colorOf(state, c)}">●</span> ${esc(c)} <small>${esc(catsOf(state, c).map((k) => CATEGORIES[k].name).join(', '))}</small></summary>${catsOf(state, c).map((k) => service(state, c, k)).join('')}${state.policy?.named && c in state.policy.named ? `<p>${state.policy.named[c] ? 'Named in the privacy policy.' : 'Not found in the privacy policy.'}</p>` : ''}${block ? blockButton(state, c, block) : ''}</details>`).join('')}</div>${block ? blocking(state, block) : ''}` : ''}
<p class="limits">${esc(LIMITS)}</p>`;
}

export const CSS = `:root{color-scheme:light}body{margin:0;background:#f8f8f5;color:#1c2421;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}small{display:block;color:#5b6560;font-size:12px;overflow-wrap:anywhere}
.head{font-size:18px;line-height:1.3;margin:0 0 8px}h3{font-size:14px;margin:18px 0 6px}svg{display:block;width:100%;height:auto}svg text{font-size:12px;fill:#1c2421}svg text.you{fill:#fff;font-weight:600}.legend{margin:4px 0 12px;text-align:center;font-size:12px}
.red{color:#b3261e}.orange{color:#b26a00}.grey{color:#6b7570}.green{color:#17693f}.blocking{border-top:1px solid #dcdfd9;margin-top:14px}.blocking label{font-weight:600}.blocking h3{margin-top:12px}.findings{list-style:none;margin:0;padding:0}.findings li{display:grid;grid-template-columns:62px 1fr;gap:8px;padding:9px 0;border-top:1px solid #dcdfd9;color:#1c2421}.findings b{font-size:12px;line-height:20px}
.findings .red b{color:#b3261e}.findings .yellow b{color:#8a5200}.findings .green b{color:#17693f}.findings .grey b{color:#5b6560}details{border-top:1px solid #dcdfd9;padding:7px 0}summary{cursor:pointer}summary small{display:inline;margin-left:4px}details p{margin:6px 0 4px 18px}.limits{font-size:12px;color:#5b6560;border-top:1px solid #dcdfd9;padding-top:10px;margin:14px 0 0}`;

export const report = (state, at) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DataMap: ${esc(state.site)}</title><style>${CSS}main{max-width:640px;margin:0 auto;padding:32px 20px 56px}h1{font-size:24px;margin:0;overflow-wrap:anywhere}</style></head><body><main><h1>${esc(state.site)}</h1><p class="grey">Seen with DataMap on ${esc(new Date(at).toISOString().slice(0, 10))}</p>${body(state)}</main></body></html>\n`;
