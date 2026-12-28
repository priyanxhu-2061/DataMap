import { domainOf } from './lib/companies.js';
import { describe } from './lib/findings.js';
import { findIn, needlesFor, textsOf } from './lib/needles.js';
import { comparePolicy, enough, textOf } from './lib/policy.js';
import { addRequest, addSent, newState, otherCompany, pressedBetween } from './lib/state.js';

// Everything lives in memory (storage.session is never written to disk) and goes when the tab closes.
const tabs = new Map(); // tabId -> { state, typed: [{ kind, value, at, needles }] }
const recent = new Map(); // tabId -> last requests to other companies, for a few seconds
const ready = chrome.storage.session.get(null).then((all) => { for (const [k, v] of Object.entries(all)) if (k.startsWith('tab')) tabs.set(Number(k.slice(3)), v); });

const timers = new Map();
function save(id) {
  if (timers.has(id)) return;
  timers.set(id, setTimeout(() => { timers.delete(id); const t = tabs.get(id); if (t) chrome.storage.session.set({ [`tab${id}`]: t }).catch(() => {}); }, 300));
}
function badge(id) {
  const s = tabs.get(id)?.state, n = s ? Object.keys(s.companies).length : 0;
  chrome.action.setBadgeText({ tabId: id, text: n ? String(n) : '' }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId: id, color: s?.sent.length ? '#b3261e' : '#4c5a54' }).catch(() => {});
}

// complete: DataMap saw the page load from its first request on.
function visit(id, url, at, complete) {
  if (!/^https?:/.test(url)) return;
  const site = domainOf(new URL(url).hostname), t = tabs.get(id);
  if (t?.state.site === site) { t.state.pages = [...t.state.pages, at].slice(-50); t.state.complete ||= complete; } else { tabs.set(id, { state: { ...newState(site, at), complete }, typed: [] }); recent.delete(id); }
  save(id);
}

function bodyOf(d) {
  const b = d.requestBody;
  if (!b) return '';
  if (b.formData) return Object.entries(b.formData).map(([k, v]) => `${k}=${v.join(',')}`).join('&').slice(0, 2e5);
  return (b.raw || []).map((r) => (r.bytes ? new TextDecoder().decode(r.bytes.slice(0, 2e5)) : '')).join('');
}

function check(id, req, typed) {
  const t = tabs.get(id);
  for (const v of typed) {
    const hit = findIn(req.texts, v.needles);
    if (!hit) continue;
    const x = { company: req.who.company, domain: req.who.domain, kind: v.kind, ...hit, at: req.at, before: !pressedBetween(t.state, v.at, req.at) };
    if (addSent(t.state, x) && v.kind !== 'text') warn(id, t, x);
  }
}
// The press of a button and the request can arrive in either order, so wait a moment before warning.
const warn = (id, t, x) => setTimeout(() => {
  x.before &&= !t.state.presses.some((p) => p >= x.at - 1000 && p <= x.at + 30);
  const saved = t.state.sent.find((s) => s.company === x.company && s.kind === x.kind);
  if (saved?.at === x.at) saved.before = x.before;
  chrome.tabs.sendMessage(id, { type: 'warn', text: describe(t.state, x) }, { frameId: 0 }).catch(() => {});
  save(id); badge(id);
}, 250);

chrome.webRequest.onBeforeRequest.addListener((d) => {
  if (d.tabId < 0 || d.type === 'main_frame' || (d.documentLifecycle && d.documentLifecycle === 'prerender')) return;
  const body = bodyOf(d);
  ready.then(() => {
    const t = tabs.get(d.tabId);
    // A last request from the page before this one does not belong to this site.
    if (!t || (d.frameId === 0 && d.initiator?.startsWith('http') && domainOf(new URL(d.initiator).hostname) !== t.state.site)) return;
    const who = otherCompany(t.state, d.url);
    if (!who) return;
    addRequest(t.state, who, d.timeStamp);
    const req = { who: { company: who.company, domain: who.domain }, at: d.timeStamp, texts: textsOf(d.url.slice(0, 1e5), body) };
    check(d.tabId, req, t.typed);
    recent.set(d.tabId, [...(recent.get(d.tabId) || []).filter((r) => d.timeStamp - r.at < 5000), req].slice(-60));
    save(d.tabId); badge(d.tabId);
  });
}, { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, ['requestBody']);

// A new page counts once its answer arrives. Downloads and empty answers do not change the page.
chrome.webRequest.onResponseStarted.addListener((d) => {
  if (d.tabId < 0 || d.documentLifecycle === 'prerender' || [204, 205].includes(d.statusCode)) return;
  if (d.responseHeaders?.some((h) => h.name.toLowerCase() === 'content-disposition' && /^attachment/i.test(h.value || ''))) return;
  ready.then(() => { visit(d.tabId, d.url, d.timeStamp, true); badge(d.tabId); });
}, { urls: ['http://*/*', 'https://*/*'], types: ['main_frame'] }, ['responseHeaders']);

chrome.tabs.onRemoved.addListener((id) => ready.then(() => { tabs.delete(id); recent.delete(id); clearTimeout(timers.get(id)); timers.delete(id); chrome.storage.session.remove(`tab${id}`); }));

async function policy(id) {
  const t = tabs.get(id), links = t.state.policyLinks;
  const texts = [];
  const page = await chrome.tabs.sendMessage(id, { type: 'policyText' }, { frameId: 0 }).catch(() => null);
  if (page) texts.push(page);
  else for (const url of links) try {
    const r = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15000) });
    if (r.ok && /html|text\/plain/.test(r.headers.get('content-type') || '')) texts.push(textOf((await r.text()).slice(0, 5e6)));
  } catch { /* the message below covers it */ }
  const text = texts.join('\n');
  t.state.policy = enough(text) ? { named: comparePolicy(text, Object.keys(t.state.companies)) }
    : { error: links.length || page ? 'DataMap could not read enough of its text. Open the privacy policy in this tab, then compare again.' : 'DataMap found no link to a privacy policy on this page. Open it in this tab, then compare again.' };
  save(id);
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  (async () => {
    await ready;
    const id = sender.tab && !sender.url?.startsWith(chrome.runtime.getURL('')) ? sender.tab.id : m.tabId;
    if (m.type === 'hello') { if (tabs.get(id)?.state.site !== domainOf(new URL(m.url).hostname)) visit(id, m.url, m.at, false); return; }
    const t = tabs.get(id);
    if (m.type === 'get') return t?.state ?? null;
    if (!t) return;
    const s = t.state;
    if (m.type === 'typed') {
      s.typed = true;
      const v = { kind: m.kind, value: m.value, at: m.at, needles: await needlesFor(m.kind, m.value) };
      const same = t.typed.find((x) => x.value === v.value && x.kind === v.kind);
      if (!same) t.typed = [...t.typed, v].slice(-12);
      // The site may have been quicker than DataMap.
      for (const r of recent.get(id) || []) if (r.at >= m.at - 50) check(id, r, [v]);
    } else if (m.type === 'press') s.presses = [...s.presses, m.at].slice(-50);
    else if (m.type === 'banner') s.bannerAt ??= m.at;
    else if (m.type === 'choice') { s.bannerAt ??= m.at; s.choices = [...s.choices, { choice: m.choice, at: m.at }].slice(-10); } else if (m.type === 'links') s.policyLinks = m.links.filter((l) => /^https?:/.test(l)).slice(0, 3);
    else if (m.type === 'policy') { await policy(id); return s; } else if (m.type === 'reset') { tabs.set(id, { state: { ...newState(s.site, Date.now()), policyLinks: s.policyLinks, complete: false }, typed: [] }); recent.delete(id); badge(id); }
    save(id);
  })().then((x) => reply(x ?? null), () => reply(null));
  return true;
});
