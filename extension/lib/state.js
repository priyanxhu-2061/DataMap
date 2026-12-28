// What DataMap remembers about one tab while it stays on one website. No addresses of pages and
// no request contents are kept.
import { domainOf, isTracking, lookup } from './companies.js';

export const newState = (site, at) => ({ site, own: ownCompany(site), startedAt: at, pages: [at], complete: true, companies: {}, blocked: {}, sent: [], stopped: [], presses: [], typed: false, bannerAt: null, choices: [], policyLinks: [], policy: null, contacts: [], baseline: null });
function ownCompany(site) { const x = lookup(site); return x.cat === 'unknown' ? null : x.company; }

// Returns the company if the request goes to somebody other than the site itself.
export function otherCompany(state, url) {
  const u = new URL(url);
  if (!/^(https?|wss?):$/.test(u.protocol) || domainOf(u.hostname) === state.site) return null;
  const x = lookup(u.hostname, u.pathname);
  return x.company === state.own ? null : { ...x, domain: domainOf(u.hostname), url: u };
}

// blocked: DataMap or another extension stopped the request before it left the browser.
export function addRequest(state, who, at, blocked = false) {
  const c = ((blocked ? state.blocked : state.companies)[who.company] ??= {});
  const s = (c[who.cat] ??= { domains: [], count: 0, seen: [] });
  s.count++;
  if (!s.domains.includes(who.domain) && s.domains.length < 10) s.domains.push(who.domain);
  // Google marks requests that were told "no consent" with gcs=G100.
  const entry = [at, who.url.searchParams.get('gcs') === 'G100' ? 1 : 0];
  if (s.seen.length < 40) s.seen.push(entry); else s.seen[39] = entry; // the first ones and the latest
}

export function addSent(state, x) {
  const old = state.sent.find((s) => s.company === x.company && s.kind === x.kind);
  if (!old) { state.sent.push(x); return true; }
  if (x.before && !old.before) { Object.assign(old, x); return true; }
  return false;
}
// Was a button pressed between typing and sending?
export const pressedBetween = (state, typedAt, at) => state.presses.some((p) => p >= typedAt && p <= at + 30);

const GRACE = 2000; // requests that were already on their way when the button was clicked
export function trackers(state, test, from = state.companies) {
  const out = new Map();
  for (const [company, cats] of Object.entries(from)) for (const [cat, s] of Object.entries(cats)) {
    if (!isTracking(cat)) continue;
    const hits = s.seen.filter(([t]) => test(t));
    if (hits.length) out.set(company, (out.get(company) ?? true) && hits.every(([, limited]) => limited));
  }
  return out; // company -> true if every request said "no consent"
}
export const beforeAnswer = (state, from) => (state.bannerAt === null ? new Map() : trackers(state, (t) => t < (state.choices[0]?.at ?? Infinity), from));
export function afterReject(state) {
  const last = state.choices.at(-1);
  if (last?.choice !== 'reject') return null;
  return { pages: state.pages.filter((p) => p > last.at).length, found: trackers(state, (t) => t > last.at + GRACE), tried: trackers(state, (t) => t > last.at + GRACE, state.blocked) };
}
