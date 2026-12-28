// Looks for the names of companies in a privacy policy. It only checks whether they are named.
import { aliasesOf } from './companies.js';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'" };
export const textOf = (html) => html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ')
  .replace(/&(#?\w+);/g, (m, e) => ENTITIES[e.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();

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
