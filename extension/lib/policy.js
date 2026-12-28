// Looks for the names of companies in a privacy policy. It only checks whether they are named.
import { aliasesOf } from './companies.js';
import { md5 } from './needles.js';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'" };
export const textOf = (html) => html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<\/?(p|div|li|h[1-6]|br|td|tr|section|article|ul|ol)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ')
  .replace(/&(#?\w+);/g, (m, e) => ENTITIES[e.toLowerCase()] ?? m).replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function names(text, company) {
  return aliasesOf(company).some((a) => {
    // Short names such as "X" or "Snap" are also ordinary words, so their case has to match.
    const flags = a.length > 5 ? 'iu' : 'u';
    if (a === 'X') return /\bX \(|\bX Corp|\bX\.com|\(formerly Twitter/u.test(text);
    return new RegExp(`(?<![\\p{L}\\p{N}])${escape(a)}(?![\\p{L}\\p{N}])`, flags).test(text);
  });
}
export const enough = (text) => text.length >= 1500;
export const comparePolicy = (text, companies) => Object.fromEntries(companies.map((c) => [c, names(text, c)]));

// Short codes of the longer sentences, to notice changes later without storing the policy.
export function sentences(text) {
  const all = new Map();
  for (const s of text.split(/[.!?](?=\s)|\n/)) {
    const plain = s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if (plain.length >= 40 && all.size < 1500) all.set(md5(plain).slice(0, 8), s.trim());
  }
  return all;
}
export function changesSince(codes, now) {
  const old = new Set(codes);
  return { added: [...now].filter(([c]) => !old.has(c)).map(([, s]) => s.slice(0, 300)), removed: codes.filter((c) => !now.has(c)).length };
}
