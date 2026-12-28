import { LAWS, letter, mailto } from './lib/letter.js';
import { CSS } from './lib/render.js';

const $ = (id) => document.getElementById(id);
$('css').textContent = CSS;
const q = new URLSearchParams(location.search), site = q.get('site') || 'the website';
$('site').textContent = site;
for (const [k, l] of Object.entries(LAWS)) $('law').add(new Option(l.name, k));
let receivers = [], edited = false;

const link = () => { $('mail').href = mailto($('to').value.trim(), { ...letter({ site }), body: $('text').value }); };
function write() {
  // Your own changes to the text are never overwritten.
  if (!edited) $('text').value = letter({ site, name: $('name').value.trim(), account: $('account').value.trim(), law: $('law').value, receivers }).body;
  link();
}
for (const id of ['name', 'account', 'law']) $(id).addEventListener('input', write);
$('to').addEventListener('input', link);
$('text').addEventListener('input', () => { edited = true; link(); });
$('copy').onclick = async () => { await navigator.clipboard.writeText($('text').value); $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy text'; }, 2000); };
write();

const r = await chrome.runtime.sendMessage({ type: 'request', site, tabId: Number(q.get('tab')) || -1 });
receivers = r?.receivers ?? [];
if (r?.contacts.length) { if (!$('to').value) $('to').value = r.contacts[0]; $('found').textContent = `Found in the privacy policy: ${r.contacts.join(', ')}. Check that it is the right one.`; } else $('found').textContent = 'DataMap found no privacy contact. Look in the site\'s privacy policy, which may have a form for this instead.';
write();
