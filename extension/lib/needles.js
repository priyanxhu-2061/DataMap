// Finds something you typed inside a request, also when it was changed into another form first.

export function md5(text) {
  const bytes = new TextEncoder().encode(text), n = bytes.length;
  const words = new Int32Array((((n + 8) >> 6) + 1) * 16);
  for (let i = 0; i < n; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8);
  words[n >> 2] |= 0x80 << ((n % 4) * 8);
  words[words.length - 2] = n * 8;
  const S = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
  let [a, b, c, d] = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  for (let i = 0; i < words.length; i += 16) {
    const old = [a, b, c, d];
    for (let j = 0; j < 64; j++) {
      const r = j >> 4;
      const f = r === 0 ? (b & c) | (~b & d) : r === 1 ? (d & b) | (~d & c) : r === 2 ? b ^ c ^ d : c ^ (b | ~d);
      const g = r === 0 ? j : r === 1 ? (5 * j + 1) % 16 : r === 2 ? (3 * j + 5) % 16 : (7 * j) % 16;
      const x = (a + f + words[i + g] + Math.floor(Math.abs(Math.sin(j + 1)) * 2 ** 32)) | 0;
      const s = S[r][j % 4];
      [a, d, c, b] = [d, c, b, (b + ((x << s) | (x >>> (32 - s)))) | 0];
    }
    [a, b, c, d] = [a + old[0], b + old[1], c + old[2], d + old[3]].map((v) => v | 0);
  }
  return [a, b, c, d].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}
const sha = async (name, text) => [...new Uint8Array(await crypto.subtle.digest(name, new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

// base64 of a longer text that contains v, at each of the three ways it can line up.
function base64Inside(v) {
  const bytes = new TextEncoder().encode(v);
  return [0, 1, 2].map((o) => btoa(String.fromCharCode(...new Uint8Array(o), ...bytes)).slice([0, 2, 3][o], Math.floor(((o + bytes.length) * 8) / 6)));
}

export async function needlesFor(kind, value) {
  const v = value.trim(), low = v.toLowerCase();
  const forms = new Set([low]);
  if (kind === 'phone') { const digits = v.replace(/\D/g, ''); forms.add(digits); forms.add(`+${digits}`); }
  const out = [...forms].map((f) => ({ text: f, how: 'readable' }));
  for (const f of new Set([v, ...forms])) for (const b of base64Inside(f)) out.push({ text: b, how: 'encoded', exact: true });
  if (kind !== 'text') for (const f of new Set([v, ...forms])) {
    out.push({ text: md5(f), how: 'scrambled' });
    for (const h of ['SHA-1', 'SHA-256']) out.push({ text: await sha(h, f), how: 'scrambled' });
  }
  return out;
}

const decode = (t) => { try { return decodeURIComponent(t); } catch { return t.replace(/%[0-9a-f]{2}/gi, (x) => { try { return decodeURIComponent(x); } catch { return x; } }); } };
const unescape = (s) => s.replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\\//g, '/');

// All the ways to read a request: as sent, and with web encoding taken off once and twice.
export function textsOf(url, body = '') {
  // In web forms "+" means a space, but elsewhere it is a plus, so both readings are tried.
  const variants = (s) => { const all = new Set(); for (const t of new Set([s, s.replace(/\+/g, ' ')])) { const once = decode(t); for (const x of [t, once, decode(once)]) { all.add(x); all.add(unescape(x)); } } return [...all]; };
  return { address: variants(url), content: body ? variants(body) : [] };
}
export function findIn(texts, needles) {
  for (const where of ['address', 'content']) for (const t of texts[where]) {
    const low = t.toLowerCase();
    for (const n of needles) if (n.exact ? t.includes(n.text) : low.includes(n.text)) return { how: n.how, where };
  }
  return null;
}
