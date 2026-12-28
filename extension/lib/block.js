// Turns the list of blocked companies into rules for Chrome, which then does the blocking.
import { ALIASES, CATEGORIES, hostsOf, isTracking } from './companies.js';

export const canBlock = (cats) => cats.some((c) => isTracking(c) || c === 'unknown');
// For "block all": services that work out of sight, so that stopping them rarely breaks a page.
export const isHidden = (cat) => ['ads', 'recording', 'analytics'].includes(cat);
export const RISK = {
  social: 'Posts, share buttons or sign-in with this company may stop working.',
  marketing: 'Sign-up forms or offers may stop working.',
  unknown: 'DataMap does not know what this address is for, so parts of a site may stop working.',
};
export const riskOf = (cats) => cats.map((c) => RISK[c]).filter(Boolean).join(' ');

const OFF = 100000;
const isDomain = (x) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x);
const isSite = (x) => /^[a-z0-9.-]+$/.test(x);

export function rulesFor(companies) {
  const rules = [];
  const add = (condition) => rules.push({ id: rules.length + 1, priority: 1, action: { type: 'block' }, condition: { domainType: 'thirdParty', ...condition } });
  for (const c of companies) {
    if (!ALIASES.has(c)) { if (isDomain(c)) add({ requestDomains: [c] }); continue; }
    const hosts = hostsOf(c), all = hosts.map(([h]) => h);
    const block = hosts.filter(([, cat]) => isTracking(cat)).map(([h]) => h);
    if (!block.length) continue;
    // Useful services of the same company stay, and its own websites keep working.
    const spare = hosts.filter(([h, cat]) => !isTracking(cat) && block.some((b) => h.endsWith(`.${b}`))).map(([h]) => h);
    add({ requestDomains: block, excludedInitiatorDomains: all, ...(spare.length ? { excludedRequestDomains: spare } : {}) });
    if (c === 'Google') add({ regexFilter: '^https?://(www\\.)?google\\.[a-z.]+/(ads|pagead|ccm|rmkt|measurement|gmp)([/?]|$)', excludedInitiatorDomains: all });
  }
  return rules;
}
// Two rules, because Chrome applies "allowAllRequests" a moment after the page starts to load, and
// the first requests of the page would still be blocked. It is needed for frames inside the page.
export function offRules(sites) {
  const domains = sites.filter(isSite);
  if (!domains.length) return [];
  return [
    { id: OFF, priority: 2, action: { type: 'allowAllRequests' }, condition: { requestDomains: domains, resourceTypes: ['main_frame'] } },
    { id: OFF + 1, priority: 2, action: { type: 'allow' }, condition: { initiatorDomains: domains } },
  ];
}
export const known = (c) => typeof c === 'string' && (ALIASES.has(c) || isDomain(c));
export const whatIsBlocked = (c) => (ALIASES.has(c) ? [...new Set(hostsOf(c).map(([, cat]) => cat).filter(isTracking))].map((k) => CATEGORIES[k].name).join(', ') : CATEGORIES.unknown.name);
