// Runs in every page. It tells DataMap what you typed, when you pressed a button and how you
// answered the cookie question. It leaves out fields for passwords, card numbers and codes.
// It does nothing before you agree on the welcome page.
(async () => {
  const began = Date.now();
  let on = false;
  try {
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.on) on = c.on.newValue === true; });
    on = (await chrome.storage.local.get('on')).on === true;
  } catch { return; }
  if (!on) return;
  const top = window === window.top;
  const send = (m) => { if (on) try { chrome.runtime.sendMessage({ ...m, at: m.at ?? Date.now() }).catch(() => {}); } catch { /* DataMap was updated or removed */ } };
  if (top) send({ type: 'hello', url: location.href, at: began });

  // What you type
  const SECRET = /pass|pwd|card|cvv|cvc|ccnum|otp|one-time|iban|ssn|aadhaar|\bpin\b|secret/i;
  function kindOf(el, value) {
    if (el.type === 'password' || /^cc-|password|one-time-code/.test(el.autocomplete || '')) return null;
    const about = [el.name, el.id, el.autocomplete, el.placeholder, el.getAttribute('aria-label')].join(' ');
    if (SECRET.test(about)) return null;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return 'email';
    const digits = value.replace(/\D/g, '').length;
    if ((el.type === 'tel' || /phone|mobile|\btel\b/i.test(about)) && digits >= 8 && digits <= 15) return 'phone';
    // Only text that is long enough not to turn up somewhere by chance.
    if (digits < 12 && value.length >= 10 && value.length <= 500 && /\s/.test(value)) return 'text';
    return null;
  }
  const typed = (e) => {
    const el = e.composedPath()[0];
    if (!on || !e.isTrusted || !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
    if (el instanceof HTMLInputElement && !['text', 'email', 'tel', 'search', 'url', ''].includes(el.type)) return;
    const value = el.value.trim(), kind = kindOf(el, value);
    if (kind) send({ type: 'typed', kind, value });
  };
  addEventListener('input', typed, true);
  addEventListener('change', typed, true);

  // The cookie question
  const KNOWN = '#onetrust-banner-sdk,#CybotCookiebotDialog,#usercentrics-root,#didomi-popup,#didomi-notice,.qc-cmp2-container,#truste-consent-track,#consent_blackbar,.cky-consent-container,.cmplz-cookiebanner,.osano-cm-window,#iubenda-cs-banner,.klaro,.cc-window,#cookie-law-info-bar,#sp-cc';
  const MAYBE = '[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[id*="gdpr" i],[role="dialog"],[role="alertdialog"],dialog';
  const TOPIC = /cookie|consent|einwilligung|consentement|consentimiento|consenso|toestemming|कुकी/i;
  const REJECT = /\b(reject|decline|refuse|deny|disagree|opt out)|do(n['’]t| not) (accept|agree|consent|allow)|(only|just) (strictly )?(necessary|essential|required)|(necessary|essential|required)( cookies)? only|without accepting|ablehnen|nur (notwendige|essenzielle|erforderliche)|refuser|sans accepter|rechazar|solo (las )?necesarias|rifiuta|weiger|alleen noodzakelijk|recusar|rejeitar|अस्वीकार/i;
  const ACCEPT = /\b(accept|agree|allow|got it|i understand|okay|ok)\b|akzeptieren|zustimmen|einverstanden|accepter|aceptar|accetta|accepteren|akkoord|aceitar|स्वीकार/i;
  const label = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 80);
  const answer = (el) => { const l = label(el); return REJECT.test(l) ? 'reject' : ACCEPT.test(l) ? 'accept' : null; };
  const BUTTON = 'button,a,[role="button"],input[type="button"],input[type="submit"]';
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 80 && r.height > 25 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden'; };
  const buttons = (el) => [...(el.shadowRoot || el).querySelectorAll(BUTTON)];
  const isBanner = (el) => {
    const text = el.shadowRoot ? el.shadowRoot.textContent : el.innerText || '';
    return text.length < 8000 && TOPIC.test(text) && buttons(el).some(answer);
  };
  let found = false;
  function look() {
    if (found || !document.body) return;
    const own = [...document.querySelectorAll(KNOWN)].some((el) => visible(el.shadowRoot?.firstElementChild || el));
    if (own || [...document.querySelectorAll(MAYBE)].slice(0, 200).some((el) => visible(el) && isBanner(el)) || (!top && innerWidth > 150 && innerHeight > 80 && isBanner(document.body))) { found = true; send({ type: 'banner' }); }
  }
  addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    const path = e.composedPath().filter((x) => x instanceof Element);
    const button = path.find((x) => x.matches(BUTTON));
    const choice = button && answer(button);
    if (choice && path.some((x) => x !== document.documentElement && (x !== document.body || !top) && (x.matches(KNOWN) || isBanner(x)))) send({ type: 'choice', choice });
  }, true);

  // Pressing any button counts, so that DataMap does not claim "before you pressed" too easily.
  const press = (e) => { if (e.isTrusted) send({ type: 'press' }); };
  addEventListener('pointerdown', (e) => { if (e.composedPath().some((x) => x instanceof Element && x.matches(BUTTON))) press(e); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Enter' || (e.key === ' ' && e.composedPath()[0] instanceof Element && e.composedPath()[0].matches(BUTTON))) press(e); }, true);
  addEventListener('submit', press, true);

  // Links to the privacy policy
  const POLICY = /privacy|datenschutz|confidentialit|privacidad|privacidade|riservatezza|गोपनीयता/i, COOKIE = /cookie[\s-]*(policy|notice|list|statement|declaration)|cookie-?richtlinie/i;
  let last = '';
  function links() {
    const all = [...document.querySelectorAll('a[href]')].filter((a) => /^https?:/.test(a.href));
    const pick = (re) => all.find((a) => re.test(a.innerText) && !/settings|choices|preferences/i.test(a.innerText)) || all.find((a) => re.test(a.pathname));
    const got = [...new Set([pick(POLICY), pick(COOKIE)].filter(Boolean).map((a) => a.href.split('#')[0]))];
    if (got.length && got.join() !== last) { last = got.join(); send({ type: 'links', links: got }); }
  }

  let timer = null;
  const scan = () => { timer = null; if (!on) return; look(); if (top) links(); };
  const soon = () => { timer ??= setTimeout(scan, 400); };
  const start = () => { scan(); new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'open'] }); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start, { once: true }); else start();

  // Warnings, shown in the main page only
  if (!top) return;
  let box;
  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m.type === 'policyText') { reply(POLICY.test(`${location.pathname} ${document.title}`) ? `${document.body.innerText.slice(0, 1e6)}\n${[...document.querySelectorAll('a[href^="mailto:"]')].map((a) => a.href.slice(7).split('?')[0]).join('\n')}` : null); return; }
    if (m.type !== 'warn') return;
    if (!box?.host.isConnected) {
      const host = document.createElement('div');
      host.style.cssText = 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647';
      box = host.attachShadow({ mode: 'closed' });
      document.documentElement.append(host);
    }
    const card = document.createElement('div'), text = document.createElement('div'), close = document.createElement('button');
    card.setAttribute('role', 'alert');
    card.style.cssText = 'display:flex;gap:12px;align-items:start;max-width:340px;margin-top:8px;padding:12px 14px;background:#fff;color:#1c2421;border:2px solid #b3261e;border-radius:8px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 18px #0003';
    const name = document.createElement('b'); name.textContent = 'DataMap: ';
    text.append(name, m.text);
    close.textContent = 'Close'; close.style.cssText = 'font:inherit;border:0;background:none;color:#1f4d3f;text-decoration:underline;cursor:pointer;padding:0';
    close.onclick = () => card.remove();
    card.append(text, close); box.append(card);
    setTimeout(() => card.remove(), 15000);
  });
})();
