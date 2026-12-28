// Turns what was seen into plain sentences. It never says that a site is safe.
import { CATEGORIES, isTracking } from './companies.js';
import { afterReject, beforeAnswer } from './state.js';

export const LIMITS = 'DataMap shows what your browser sent while you were on this site. It cannot see what the site does with your data on its own servers, and some requests hide their contents. Finding nothing does not mean that a site is safe.';
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const list = (x) => (x.length > 6 ? `${x.slice(0, 6).join(', ')} and ${x.length - 6} more` : x.length > 1 ? `${x.slice(0, -1).join(', ')} and ${x.at(-1)}` : x[0] || '');
export const KIND = { email: 'your e-mail address', phone: 'your phone number', text: 'text you typed' };
const HOW = { readable: '', encoded: ' It was encoded, which is easy to undo.', scrambled: ' It was scrambled into a code, which can still be used to recognise you.' };

// Every company the site uses, also when the request was blocked.
export const used = (state) => [...new Set([...Object.keys(state.companies), ...Object.keys(state.blocked)])];
export const catsOf = (state, company) => [...new Set([...Object.keys(state.companies[company] || {}), ...Object.keys(state.blocked[company] || {})])].sort((a, b) => Object.keys(CATEGORIES).indexOf(a) - Object.keys(CATEGORIES).indexOf(b));
// Contacted for tracking, not counting what was blocked.
export const tracks = (state, company) => Object.keys(state.companies[company] || {}).some(isTracking);
export const purpose = (state, company) => catsOf(state, company).map((c) => CATEGORIES[c].name).join(', ');
export const describe = (state, s) => `${KIND[s.kind][0].toUpperCase()}${KIND[s.kind].slice(1)} was sent to ${s.company} (${purpose(state, s.company) || CATEGORIES.unknown.name})${s.before ? ' before you pressed a button' : ''}.`;

export const freshTrackers = (state) => (state.baseline ? used(state).filter((c) => catsOf(state, c).some(isTracking) && !state.baseline.tracking.includes(c)) : []);

export function findings(state) {
  const out = [], add = (level, title, detail = '') => out.push({ level, title, detail });
  const companies = used(state);
  const tracking = companies.filter((c) => catsOf(state, c).some(isTracking));

  if (!state.complete) add('grey', 'DataMap did not see this page from the start. Reload it for the full picture.');
  for (const s of [...state.sent].sort((a, b) => b.before - a.before)) add(s.before || catsOf(state, s.company).some(isTracking) ? 'red' : 'yellow', describe(state, s), `Found in the ${s.where} of a request to ${s.domain}.${HOW[s.how]}`);

  for (const s of state.stopped) if (!state.sent.some((x) => x.company === s.company && x.kind === s.kind)) add('green', `The site tried to send ${KIND[s.kind]} to ${s.company}, but it was blocked.`);
  const stopped = Object.keys(state.blocked);
  if (stopped.length) add('green', `Requests to ${many(stopped.length, 'company', 'companies')} were blocked.`, list(stopped));

  const split = (map) => [[...map].filter(([, limited]) => !limited).map(([c]) => c), [...map].filter(([, limited]) => limited).map(([c]) => c)];
  const LIMITED = 'The requests were marked "no consent", so less may be stored.';
  if (state.bannerAt !== null) {
    const [full, limited] = split(beforeAnswer(state));
    if (full.length) add('red', `${many(full.length, 'tracking company was', 'tracking companies were')} contacted before you answered the cookie question.`, list(full));
    if (limited.length) add('yellow', `${list(limited)} ${limited.length === 1 ? 'was' : 'were'} contacted in a limited way before you answered.`, LIMITED);
    const tried = [...beforeAnswer(state, state.blocked).keys()];
    if (tried.length) add('yellow', `The site tried to contact ${many(tried.length, 'tracking company', 'tracking companies')} before you answered the cookie question.`, `${list(tried)}. The requests were blocked.`);
    if (!full.length && !limited.length && !tried.length && state.complete) add('green', 'No tracking companies seen before you answered the cookie question.');
  } else if (tracking.length) add('grey', 'DataMap saw no cookie question on this site.', 'You may have answered it earlier, or the site may not ask in your country.');

  const reject = afterReject(state);
  if (reject) {
    const [full, limited] = split(reject.found);
    if (full.length) add('red', `You rejected cookies, but ${many(full.length, 'tracking company is', 'tracking companies are')} still contacted.`, list(full));
    if (limited.length) add('yellow', `After you rejected, ${list(limited)} ${limited.length === 1 ? 'is' : 'are'} still contacted in a limited way.`, LIMITED);
    // Blocking must not make the site look better than it is.
    const tried = [...reject.tried.keys()];
    if (tried.length) add('yellow', `You rejected cookies, but the site still tried to contact ${many(tried.length, 'tracking company', 'tracking companies')}.`, `${list(tried)}. The requests were blocked.`);
    if (!reject.pages) add('grey', 'You rejected cookies. Reload the page to see whether tracking stops.');
    else if (!full.length && !limited.length && !tried.length) add('green', `After you rejected, no tracking companies were seen on ${many(reject.pages, 'page', 'pages')}.`);
  }

  // What is new since earlier visits, if history is on.
  const fresh = freshTrackers(state);
  if (fresh.length) add('yellow', `${many(fresh.length, 'tracking company', 'tracking companies')} not seen on your earlier visits.`, `${list(fresh)}. Your last visit was on ${day(state.baseline.at)}. You may also have opened other pages this time.`);
  const change = state.policy?.changed;
  if (change?.added.length || change?.removed) add('yellow', `The privacy policy has changed since you compared it on ${day(change.since)}.`, change.added.length ? `${many(change.added.length, 'sentence is', 'sentences are')} new or different, such as: "${change.added[0]}"` : `${many(change.removed, 'sentence was', 'sentences were')} removed.`);
  else if (change) add('grey', `The privacy policy has not changed since you compared it on ${day(change.since)}.`);

  const p = state.policy;
  if (p?.error) add('grey', 'The privacy policy could not be compared.', p.error);
  else if (p) {
    const missing = tracking.filter((c) => p.named[c] === false), later = tracking.filter((c) => !(c in p.named));
    if (missing.length) add('yellow', `${many(missing.length, 'tracking company', 'tracking companies')} not found in the privacy policy.`, `${list(missing)}. The policy may describe them without a name, or list them on another page.`);
    else if (tracking.length && !later.length) add('green', `The privacy policy names ${tracking.length === 1 ? 'the tracking company' : `all ${tracking.length} tracking companies`} seen here.`);
    if (later.length) add('grey', `${list(later)} appeared after the policy was compared.`, 'Compare it again.');
  }
  if (state.typed && !state.sent.length) add('grey', 'DataMap did not see your typed details go to another company.');
  return out;
}

export function headline(state) {
  const all = Object.keys(state.companies), t = all.filter((c) => tracks(state, c)).length;
  if (!all.length) return 'No other companies seen yet';
  return `This site contacts ${many(all.length, 'other company', 'other companies')}${t ? `, ${t} for tracking` : ''}`;
}
