// What is remembered about a site between visits, if you switch it on. It holds names of companies
// and kinds of details ("e-mail"), never the details themselves or addresses of pages.
import { catsOf, used } from './findings.js';
import { isTracking } from './companies.js';
import { afterReject, beforeAnswer } from './state.js';

const LIMIT = 500; // sites
const full = (map) => [...map].filter(([, limited]) => !limited).map(([c]) => c);
const union = (a = [], b = []) => [...new Set([...a, ...b])];

export const baselineOf = (r) => (r ? { at: r.last, tracking: r.tracking } : null);

export function merge(old, state, now) {
  const r = structuredClone(old ?? { site: state.site, first: state.startedAt, visits: 0, starts: [], companies: {}, tracking: [], sent: [], before: [], reject: null });
  if (!r.starts.includes(state.startedAt)) { r.visits++; r.starts = [...r.starts, state.startedAt].slice(-20); }
  r.last = Math.max(r.last ?? 0, now);
  for (const c of used(state)) r.companies[c] = union(r.companies[c], catsOf(state, c));
  r.tracking = Object.keys(r.companies).filter((c) => r.companies[c].some(isTracking));
  for (const s of state.sent) {
    const e = r.sent.find((x) => x.company === s.company && x.kind === s.kind);
    if (e) { e.before ||= s.before; e.last = Math.max(e.last, s.at); } else r.sent.push({ company: s.company, kind: s.kind, before: s.before, last: s.at });
  }
  // What the site tried counts too. Otherwise blocking would make it look better than it is.
  r.before = union(r.before, [...full(beforeAnswer(state)), ...full(beforeAnswer(state, state.blocked))]);
  const rejected = afterReject(state);
  const still = rejected && [...full(rejected.found), ...full(rejected.tried)].length;
  if (rejected && (still || rejected.pages)) r.reject = still ? 'continues' : rejected.found.size || rejected.tried.size ? 'limited' : 'stopped';
  if (state.policy?.named) r.missing = Object.entries(state.policy.named).filter(([c, named]) => !named && r.tracking.includes(c)).map(([c]) => c);
  if (state.contacts?.length) r.contacts = state.contacts;
  return r;
}

export function trim(sites) {
  const all = Object.values(sites);
  if (all.length <= LIMIT) return sites;
  return Object.fromEntries(all.sort((a, b) => b.last - a.last).slice(0, LIMIT).map((r) => [r.site, r]));
}

// Who got your details, over all sites.
export function receivers(sites) {
  const out = new Map();
  for (const r of Object.values(sites)) for (const s of r.sent) {
    const e = out.get(s.company) ?? { company: s.company, kinds: [], sites: [] };
    e.kinds = union(e.kinds, [s.kind]); e.sites = union(e.sites, [r.site]);
    out.set(s.company, e);
  }
  return [...out.values()].sort((a, b) => b.sites.length - a.sites.length || a.company.localeCompare(b.company));
}

const REJECT = { continues: 'Tracking continued', limited: 'Limited tracking continued', stopped: 'No tracking seen' };
export function compareSites(a, b) {
  const n = (x) => (x.length ? String(x.length) : 'None seen');
  const row = (name, f) => ({ name, values: [f(a), f(b)] });
  const rows = [
    row('Tracking companies', (r) => n(r.tracking)), row('Other companies', (r) => n(Object.keys(r.companies).filter((c) => !r.tracking.includes(c)))),
    row('Got details you typed', (r) => (r.sent.length ? union(r.sent.map((s) => s.company)).join(', ') : 'None seen')),
    row('Tracking before your answer', (r) => n(r.before)), row('After you rejected', (r) => REJECT[r.reject] ?? 'Not tested'),
    row('Not named in the policy', (r) => (r.missing ? (r.missing.length ? String(r.missing.length) : 'None') : 'Not compared')), row('Visits', (r) => String(r.visits)),
  ];
  const [x, y] = [a.tracking.length, b.tracking.length];
  const verdict = x === y ? `DataMap saw the same number of tracking companies on both sites.` : `DataMap saw fewer tracking companies on ${x < y ? a.site : b.site} (${Math.min(x, y)}) than on ${x < y ? b.site : a.site} (${Math.max(x, y)}).`;
  return { rows, verdict, common: a.tracking.filter((c) => b.tracking.includes(c)) };
}
