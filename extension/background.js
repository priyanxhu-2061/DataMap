import { known, offRules, rulesFor } from './lib/block.js';
import { domainOf } from './lib/companies.js';
import { describe, freshTrackers, used } from './lib/findings.js';
import { baselineOf, merge, trim } from './lib/history.js';
import { contactsIn } from './lib/letter.js';
import { findIn, needlesFor, textsOf } from './lib/needles.js';
import { changesSince, comparePolicy, enough, sentences, textOf } from './lib/policy.js';
import { addRequest, addSent, newState, otherCompany, pressedBetween } from './lib/state.js';

// This lives in memory (storage.session is never written to disk) and goes when the tab closes.
const tabs = new Map(); // tabId -> { state, typed: [{ kind, value, at, needles }] }
const recent = new Map(); // tabId -> last requests to other companies, for a few seconds
// Nothing is read before you agree on the welcome page. null: not known yet.
let on = null;
// Written to disk only when you switch the history on.
let history = { on: false, sites: {} };
let blocking = { companies: [], off: [] };
let offNow = []; // the same for private windows, kept in memory only
const ready = Promise.all([chrome.storage.session.get(null), chrome.storage.local.get(['on', 'history', 'blocking'])]).then(([all, local]) => {
  on = local.on === true;
  history = local.history ?? history;
  blocking = local.blocking ?? blocking;
  offNow = all.offNow ?? offNow;
  for (const [k, v] of Object.entries(all)) if (k.startsWith('tab')) tabs.set(Number(k.slice(3)), v); });

const timers = new Map();
function save(id) {
  if (timers.has(id)) return;
  timers.set(id, setTimeout(() => { timers.delete(id); const t = tabs.get(id); if (t) { chrome.storage.session.set({ [`tab${id}`]: t }).catch(() => {}); remember(id, t); } }, 300));
}
const store = () => chrome.storage.local.set({ history });
async function remember(id, t) {
  if (!history.on || t.skip) return;
  // Private windows are never remembered.
  t.private ??= (await chrome.tabs.get(id).catch(() => null))?.incognito ?? true;
  if (t.private || !history.on || t.skip) return;
  history.sites[t.state.site] = merge(history.sites[t.state.site], t.state, Date.now());
  history.sites = trim(history.sites);
  store();
}
// Deleted sites stay deleted while they are open in a tab.
const forget = (site) => { for (const [id, t] of tabs) if (!site || t.state.site === site) { t.skip = true; t.state.baseline = null; save(id); } };
function badge(id) {
  const s = tabs.get(id)?.state, n = s ? Object.keys(s.companies).length : 0;
  chrome.action.setBadgeText({ tabId: id, text: n ? String(n) : '' }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId: id, color: s?.sent.length ? '#b3261e' : s && freshTrackers(s).length ? '#8a5200' : '#4c5a54' }).catch(() => {});
}

// complete: DataMap saw the page load from its first request on.
function visit(id, url, at, complete) {
  if (!on || !/^https?:/.test(url)) return;
  const site = domainOf(new URL(url).hostname), t = tabs.get(id);
  if (t?.state.site === site) { t.state.pages = [...t.state.pages, at].slice(-50); t.state.complete ||= complete; if (t.skip === 'until next page') t.skip = false; } else { tabs.set(id, { state: { ...newState(site, at), complete, baseline: history.on ? baselineOf(history.sites[site]) : null }, typed: [] }); recent.delete(id); }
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
    if (req.blocked) { if (!t.state.stopped.some((s) => s.company === x.company && s.kind === x.kind)) t.state.stopped.push({ company: x.company, kind: x.kind }); } else if (addSent(t.state, x) && v.kind !== 'text') warn(id, t, x);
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

const waiting = new Map(); // requestId -> request that has not left yet
const EVERYTHING = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };
chrome.webRequest.onBeforeRequest.addListener((d) => {
  if (on === false || d.tabId < 0 || d.type === 'main_frame' || (d.documentLifecycle && d.documentLifecycle === 'prerender')) return;
  waiting.set(d.requestId, { tabId: d.tabId, frameId: d.frameId, initiator: d.initiator, url: d.url, timeStamp: d.timeStamp, body: bodyOf(d) });
}, EVERYTHING, ['requestBody']);

// Chrome announces a request before an extension blocks it. It counts once it is really sent.
function settle(requestId, blocked) {
  const d = waiting.get(requestId);
  if (!d) return;
  waiting.delete(requestId);
  ready.then(() => {
    if (!on) return;
    const t = tabs.get(d.tabId);
    // A last request from the page before this one does not belong to this site.
    if (!t || (d.frameId === 0 && d.initiator?.startsWith('http') && domainOf(new URL(d.initiator).hostname) !== t.state.site)) return;
    const who = otherCompany(t.state, d.url);
    if (!who) return;
    addRequest(t.state, who, d.timeStamp, blocked);
    const req = { who: { company: who.company, domain: who.domain }, at: d.timeStamp, blocked, texts: textsOf(d.url.slice(0, 1e5), d.body) };
    check(d.tabId, req, t.typed);
    recent.set(d.tabId, [...(recent.get(d.tabId) || []).filter((r) => d.timeStamp - r.at < 5000), req].slice(-60));
    save(d.tabId); badge(d.tabId);
  });
}
chrome.webRequest.onSendHeaders.addListener((d) => settle(d.requestId, false), EVERYTHING);
chrome.webRequest.onResponseStarted.addListener((d) => settle(d.requestId, false), EVERYTHING);
chrome.webRequest.onErrorOccurred.addListener((d) => { if (d.error === 'net::ERR_BLOCKED_BY_CLIENT') settle(d.requestId, true); else waiting.delete(d.requestId); }, EVERYTHING);

async function applyBlocking() {
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old.map((r) => r.id), addRules: on ? [...rulesFor(blocking.companies), ...offRules(blocking.off)] : [] });
  const now = await chrome.declarativeNetRequest.getSessionRules();
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: now.map((r) => r.id), addRules: on ? offRules(offNow) : [] });
}
// The company list can change with an update of DataMap.
chrome.runtime.onInstalled.addListener(async () => {
  await ready; await applyBlocking();
  // Asked once. Whoever says "Not now" is not asked again with every update.
  if ((await chrome.storage.local.get('on')).on === undefined) chrome.tabs.create({ url: 'welcome.html' });
});
async function power(next) {
  on = next;
  await chrome.storage.local.set({ on });
  if (!on) {
    const open = [...tabs.keys()];
    for (const t of timers.values()) clearTimeout(t);
    timers.clear(); tabs.clear(); recent.clear(); waiting.clear();
    await chrome.storage.session.remove(open.map((id) => `tab${id}`));
    open.forEach(badge);
  }
  await applyBlocking();
}
async function changeBlocking(next, nextOff = offNow) {
  const before = [blocking, offNow];
  [blocking, offNow] = [next, nextOff];
  try { await applyBlocking(); } catch (e) { [blocking, offNow] = before; await applyBlocking().catch(() => {}); throw e; }
  if (next !== before[0]) await chrome.storage.local.set({ blocking });
  if (nextOff !== before[1]) await chrome.storage.session.set({ offNow });
}
const without = (list, x) => list.filter((y) => y !== x);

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
  let raw = '';
  const page = await chrome.tabs.sendMessage(id, { type: 'policyText' }, { frameId: 0 }).catch(() => null);
  if (page) texts.push(page), raw = page;
  else for (const url of links) try {
    const r = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15000) });
    if (r.ok && /html|text\/plain/.test(r.headers.get('content-type') || '')) { const html = (await r.text()).slice(0, 5e6); raw += html.replaceAll('&#64;', '@'); texts.push(textOf(html)); }
  } catch { /* the message below covers it */ }
  const text = texts.join('\n');
  t.state.policy = enough(text) ? { named: comparePolicy(text, used(t.state)) }
    : { error: links.length || page ? 'DataMap could not read enough of its text. Open the privacy policy in this tab, then compare again.' : 'DataMap found no link to a privacy policy on this page. Open it in this tab, then compare again.' };
  t.state.contacts = contactsIn(raw, t.state.site);
  if (t.state.policy.named && history.on && !t.skip) {
    const now = sentences(text), old = history.sites[t.state.site]?.policy, source = page ? 'page' : 'link';
    // A page and a download split into sentences differently, so only the same kind is compared.
    if (old?.source === source) t.state.policy.changed = { since: old.at, ...changesSince(old.codes, now) };
    await remember(id, t);
    const r = history.sites[t.state.site];
    if (r) { r.policy = { source, at: Date.now(), codes: [...now.keys()] }; store(); }
  }
  save(id);
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  (async () => {
    await ready;
    const id = sender.tab && !sender.url?.startsWith(chrome.runtime.getURL('')) ? sender.tab.id : m.tabId;
    if (!on && m.type === 'get') return { off: true };
    if (m.type === 'hello') { if (tabs.get(id)?.state.site !== domainOf(new URL(m.url).hostname)) visit(id, m.url, m.at, false); return; }
    if (!sender.tab || sender.url?.startsWith(chrome.runtime.getURL(''))) {
      if (m.type === 'power') { if (typeof m.on === 'boolean') await power(m.on); return on; }
      if (m.type === 'blocking') return blocking;
      if (m.type === 'block') { await changeBlocking({ ...blocking, companies: [...new Set([...blocking.companies, ...m.companies.filter(known)])] }); return blocking; }
      if (m.type === 'unblock') { await changeBlocking({ ...blocking, companies: without(blocking.companies, m.company) }); return blocking; }
      if (m.type === 'blockHere') {
        const secret = m.tabId > 0 && (await chrome.tabs.get(m.tabId).catch(() => null))?.incognito;
        const change = (list) => (m.on ? without(list, m.site) : [...new Set([...list, m.site])]);
        if (secret) await changeBlocking(blocking, change(offNow)); else await changeBlocking({ ...blocking, off: change(blocking.off) });
        return blocking;
      }
      if (m.type === 'history') return history;
      if (m.type === 'historyOn') {
        history.on = m.on === true;
        // Sites that are already open count only once you load a page there again.
        if (history.on) for (const [k, x] of tabs) { x.skip = 'until next page'; save(k); }
        await store();
        return history;
      }
      if (m.type === 'forget') { forget(m.site); if (m.site) delete history.sites[m.site]; else history.sites = {}; await store(); return history; }
      if (m.type === 'request') {
        const open = tabs.get(id)?.state, r = history.sites[m.site];
        if (open?.site === m.site && !open.contacts.length) await policy(id);
        const here = open?.site === m.site ? open : null;
        return { contacts: here?.contacts.length ? here.contacts : r?.contacts ?? [], links: here?.policyLinks ?? [], receivers: [...new Set([...(here?.sent ?? []), ...(r?.sent ?? [])].map((s) => s.company))] };
      }
    }
    if (!on) return;
    const t = tabs.get(id);
    if (m.type === 'get') return t ? { state: t.state, block: { companies: blocking.companies, off: [...blocking.off, ...offNow].includes(t.state.site) } } : null;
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
    else if (m.type === 'policy') { await policy(id); return s; } else if (m.type === 'reset') { tabs.set(id, { state: { ...newState(s.site, Date.now()), policyLinks: s.policyLinks, contacts: s.contacts, baseline: s.baseline, complete: false }, typed: [], skip: t.skip }); recent.delete(id); badge(id); }
    save(id);
  })().then((x) => reply(x ?? null), () => reply(null));
  return true;
});
