import { CSS } from './lib/render.js';

const $ = (id) => document.getElementById(id);
$('css').textContent = CSS;
function show(on, asked) {
  $('yes').hidden = $('no').hidden = on; $('off').hidden = !on;
  $('status').textContent = on ? 'DataMap is on. Open a website, or reload one that is already open, and press the DataMap button in the toolbar.'
    : asked ? 'DataMap is off. It reads nothing and blocks nothing. To switch it on later, press the DataMap button in the toolbar.' : '';
}
const set = async (on) => show((await chrome.runtime.sendMessage({ type: 'power', on })) === true, true);
$('yes').onclick = () => set(true);
$('no').onclick = $('off').onclick = () => set(false);
show((await chrome.runtime.sendMessage({ type: 'power' })) === true, false);
