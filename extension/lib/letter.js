// Finds who to write to, and writes the request. DataMap never sends it.
const MAIL = /[a-z0-9][a-z0-9._%+-]{0,63}@(?:[a-z0-9-]{1,63}\.)+[a-z]{2,24}/gi;
const GOOD = /privacy|dpo|data-?protection|datenschutz|gdpr|ccpa|dsar|grievance|privacidad|privacidade|confidentialite|rgpd|legal/i;
const BAD = /\.(png|jpe?g|gif|svg|webp|css|js)$|example\.|sentry|noreply|no-reply|@\dx/i;

export function contactsIn(text, site) {
  const label = site.split('.')[0];
  const found = [...new Set((text.match(MAIL) || []).map((m) => m.toLowerCase()))].filter((m) => !BAD.test(m));
  const score = (m) => (GOOD.test(m) ? 2 : 0) + (m.split('@')[1].includes(label) ? 1 : 0);
  // An address of somebody else is worse than none, so it needs at least one sign that it fits.
  return found.filter(score).sort((a, b) => score(b) - score(a)).slice(0, 3);
}

export const LAWS = {
  general: { name: 'No law named (works anywhere)', text: '', time: 'Please confirm in writing when this is done.' },
  gdpr: { name: 'EU or UK (GDPR)', text: ' under Article 17 of the GDPR (or the UK GDPR)', time: 'Please answer within one month, as Article 12(3) requires.' },
  ccpa: { name: 'California (CCPA)', text: ' under the California Consumer Privacy Act (section 1798.105)', time: 'Please answer within 45 days, as the law requires.' },
};
export function letter({ site, name, account, law = 'general', receivers = [] }) {
  const l = LAWS[law] ?? LAWS.general;
  const body = [
    'Hello,', '',
    `I ask you to delete the personal data that you hold about me${l.text}.`, '',
    `Website: ${site}`, `My account or e-mail address: ${account || '[your e-mail address on this site]'}`, '',
    'This includes my account, my orders and messages, and data used for statistics or advertising. If you have to keep something by law, please tell me what, why and for how long.', '',
    ...(receivers.length ? [`While I used your website, my browser sent details that I typed to: ${receivers.join(', ')}. Please also ask them, and anyone else you shared my data with, to delete it.`, ''] : ['Please also ask anyone you shared my data with to delete it.', '']),
    l.time, '', 'Thank you,', name || '[your name]',
  ].join('\n');
  return { subject: `Request to delete my personal data (${site})`, body };
}
export const mailto = (to, { subject, body }) => `mailto:${encodeURIComponent(to).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
