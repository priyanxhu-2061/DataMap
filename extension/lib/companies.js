// Who is behind an address, and what the service is for. This is DataMap's own list, written for
// this project, because the large public tracker lists do not allow commercial use.
import { getDomain } from '../vendor/tldts.js';

// tracking: the service follows visitors, for ads, statistics or marketing.
export const CATEGORIES = {
  ads: { name: 'advertising', tracking: true, about: 'Uses what you do to choose, sell or measure ads.' },
  recording: { name: 'visit recording', tracking: true, about: 'Can record how you move, click and scroll on the page.' },
  analytics: { name: 'visitor statistics', tracking: true, about: 'Counts visitors and what they do on the site.' },
  marketing: { name: 'marketing', tracking: true, about: 'Stores contacts and sends marketing messages.' },
  social: { name: 'social media', tracking: true, about: 'Shows posts or buttons, and can see that you visited.' },
  tags: { name: 'script loader', about: 'Loads other scripts for the site.' },
  consent: { name: 'cookie question', about: 'Shows the cookie question and stores your answer.' },
  support: { name: 'customer chat', about: 'Runs the chat or help window.' },
  payment: { name: 'payment', about: 'Handles payments or checks them for fraud.' },
  security: { name: 'security', about: 'Checks that you are a person, or protects sign-in.' },
  errors: { name: 'error reports', about: 'Tells the site when something breaks.' },
  content: { name: 'content', about: 'Delivers files, fonts, maps or videos.' },
  unknown: { name: 'not in our list', about: 'DataMap does not know what this address is for.' },
};
export const isTracking = (cat) => Boolean(CATEGORIES[cat]?.tracking);

// name | other names used in privacy policies | category: addresses; ...
const LIST = `
Google|Alphabet,YouTube,DoubleClick,AdSense|ads: doubleclick.net googlesyndication.com googleadservices.com adservice.google.com 2mdn.net admob.com; analytics: google-analytics.com analytics.google.com; tags: googletagmanager.com googletagservices.com; security: recaptcha.net accounts.google.com; content: fonts.googleapis.com fonts.gstatic.com gstatic.com googleapis.com googleusercontent.com youtube.com youtube-nocookie.com ytimg.com googlevideo.com ggpht.com google.com firebaseio.com; errors: crashlytics.com; analytics: app-measurement.com
Meta|Facebook,Instagram,WhatsApp|ads: connect.facebook.net facebook.net; social: facebook.com fbcdn.net instagram.com cdninstagram.com whatsapp.net whatsapp.com threads.net
Microsoft|Bing,Clarity|ads: bat.bing.com bing.com adnxs.com msads.net; recording: clarity.ms; content: azureedge.net windows.net msecnd.net office.net microsoft.com live.com azurefd.net; security: microsoftonline.com msauth.net; errors: applicationinsights.azure.com visualstudio.com
LinkedIn||ads: px.ads.linkedin.com ads.linkedin.com licdn.com; social: linkedin.com
Amazon|AWS,CloudFront|ads: amazon-adsystem.com; content: cloudfront.net amazonaws.com media-amazon.com ssl-images-amazon.com; payment: payments-amazon.com
TikTok|ByteDance|ads: analytics.tiktok.com ads.tiktok.com; social: tiktok.com ttwstatic.com tiktokcdn.com
X|Twitter|ads: ads-twitter.com analytics.twitter.com; social: twitter.com x.com twimg.com t.co
Pinterest||ads: ct.pinterest.com; social: pinterest.com pinimg.com
Snap|Snapchat|ads: sc-static.net tr.snapchat.com; social: snapchat.com
Reddit||ads: redditstatic.com ads.reddit.com; social: reddit.com redd.it
Yahoo|Verizon Media,Oath|ads: ads.yahoo.com analytics.yahoo.com yimg.com advertising.com; content: yahoo.com
Yandex||analytics: mc.yandex.ru mc.yandex.com metrika.yandex.ru; ads: an.yandex.ru; content: yandex.ru yandex.net yastatic.net
Adobe|Omniture,Marketo,Demdex|analytics: omtrdc.net 2o7.net; ads: demdex.net everesttech.net; tags: adobedtm.com; marketing: marketo.net marketo.com mktoresp.com; content: typekit.net adobe.com
Oracle|BlueKai,Eloqua|ads: bluekai.com addthis.com; marketing: eloqua.com en25.com
Salesforce|Pardot,Krux|marketing: pardot.com exacttarget.com krxd.net evergage.com; support: salesforceliveagent.com force.com salesforce.com
HubSpot||marketing: hubspot.com hs-scripts.com hs-analytics.net hsforms.com hsforms.net hs-banner.com hscollectedforms.net hubapi.com usemessages.com hsadspixel.net
Criteo||ads: criteo.com criteo.net
Taboola||ads: taboola.com
Outbrain||ads: outbrain.com
The Trade Desk||ads: adsrvr.org
Magnite|Rubicon Project,Telaria|ads: rubiconproject.com
PubMatic||ads: pubmatic.com
Index Exchange||ads: casalemedia.com indexww.com
OpenX||ads: openx.net
Quantcast||ads: quantserve.com quantcount.com; consent: quantcast.mgr.consensu.org
Comscore|Scorecard Research|analytics: scorecardresearch.com
Nielsen||analytics: imrworldwide.com exelator.com
LiveRamp||ads: rlcdn.com pippio.com ats.rlcdn.com
Lotame||ads: crwdcntrl.net
ID5||ads: id5-sync.com
33Across||ads: 33across.com tynt.com
Sharethrough||ads: sharethrough.com
TripleLift||ads: 3lift.com
Sovrn||ads: lijit.com sovrn.com
Smart AdServer|Equativ|ads: smartadserver.com
Teads||ads: teads.tv
Xandr||ads: xandr.com
MediaMath||ads: mathtag.com
RTB House||ads: rtbhouse.com creativecdn.com
AdRoll|NextRoll|ads: adroll.com
Media.net||ads: media.net
InMobi||ads: inmobi.com
Adform||ads: adform.net adformdsp.net
Awin||ads: awin1.com dwin1.com zenaps.com
Rakuten||ads: linksynergy.com rakutenmarketing.com
Impact||ads: impactradius-event.com impact.com ojrq.net
BidSwitch|IPONWEB|ads: bidswitch.net
Hotjar|Contentsquare|recording: hotjar.com hotjar.io contentsquare.net
FullStory||recording: fullstory.com
Mouseflow||recording: mouseflow.com
Smartlook||recording: smartlook.com
LogRocket||recording: logrocket.com logrocket.io lr-ingest.io lr-in.com
Lucky Orange||recording: luckyorange.com luckyorange.net
Inspectlet||recording: inspectlet.com
Crazy Egg||recording: crazyegg.com
Heap||analytics: heap.io heapanalytics.com
Mixpanel||analytics: mixpanel.com mxpnl.com
Amplitude||analytics: amplitude.com
Segment|Twilio|analytics: segment.com segment.io
PostHog||analytics: posthog.com
Matomo||analytics: matomo.cloud
Plausible||analytics: plausible.io
Kissmetrics||analytics: kissmetrics.com kissmetrics.io
Chartbeat||analytics: chartbeat.com chartbeat.net
Parse.ly||analytics: parsely.com
Optimizely||analytics: optimizely.com
VWO|Visual Website Optimizer,Wingify|analytics: visualwebsiteoptimizer.com
AB Tasty||analytics: abtasty.com
CleverTap||marketing: clevertap.com clevertap-prod.com wzrkt.com
MoEngage||marketing: moengage.com
WebEngage||marketing: webengage.com webengage.co
Braze||marketing: braze.com appboycdn.com
Klaviyo||marketing: klaviyo.com
Mailchimp|Intuit|marketing: mailchimp.com chimpstatic.com list-manage.com
Brevo|Sendinblue|marketing: brevo.com sendinblue.com sibautomation.com
ActiveCampaign||marketing: activecampaign.com trackcmp.net
OneSignal||marketing: onesignal.com
Attentive||marketing: attn.tv attentivemobile.com
Yotpo||marketing: yotpo.com
Branch||analytics: branch.io app.link
AppsFlyer||analytics: appsflyer.com
Adjust||analytics: adjust.com
Tealium||tags: tiqcdn.com tealiumiq.com
OneTrust|CookiePro,Optanon|consent: onetrust.com cookielaw.org cookiepro.com
Cookiebot|Usercentrics,Cybot|consent: cookiebot.com usercentrics.eu usercentrics.com
Didomi||consent: didomi.io privacy-center.org
Sourcepoint||consent: sp-prod.net privacy-mgmt.com
TrustArc|TRUSTe|consent: trustarc.com truste.com
CookieYes||consent: cookieyes.com cdn-cookieyes.com
Osano||consent: osano.com
iubenda||consent: iubenda.com
Intercom||support: intercom.io intercomcdn.com
Zendesk||support: zendesk.com zdassets.com zopim.com
Freshworks|Freshchat,Freshdesk|support: freshchat.com freshworks.com freshdesk.com
Tawk.to||support: tawk.to
Drift||support: drift.com driftt.com
Crisp||support: crisp.chat
LiveChat||support: livechatinc.com
Stripe||payment: stripe.com stripe.network
PayPal|Braintree|payment: paypal.com paypalobjects.com braintreegateway.com braintree-api.com
Razorpay||payment: razorpay.com
PayU||payment: payu.in payu.com
Klarna||payment: klarna.com klarnaservices.com klarnacdn.net
Adyen||payment: adyen.com
Cloudflare||security: challenges.cloudflare.com; analytics: cloudflareinsights.com; content: cdnjs.cloudflare.com cloudflare.com
hCaptcha|Intuition Machines|security: hcaptcha.com
Auth0|Okta|security: auth0.com okta.com oktacdn.com
Forter||security: forter.com
Sentry|Functional Software|errors: sentry.io sentry-cdn.com
Datadog||errors: datadoghq.com datadoghq-browser-agent.com datadoghq.eu
New Relic||errors: newrelic.com nr-data.net
Bugsnag||errors: bugsnag.com
Rollbar||errors: rollbar.com
Akamai||content: akamaihd.net akamaized.net edgesuite.net edgekey.net; errors: go-mpulse.net
Fastly||content: fastly.net fastly-insights.com
jsDelivr||content: jsdelivr.net
unpkg||content: unpkg.com
jQuery||content: jquery.com
Bootstrap||content: bootstrapcdn.com
Font Awesome||content: fontawesome.com
Vimeo||content: vimeo.com vimeocdn.com
Mapbox||content: mapbox.com
Shopify||content: shopify.com shopifycdn.com shopifycdn.net myshopify.com; analytics: shopifysvc.com
WordPress|Automattic,Gravatar,Jetpack|content: wp.com gravatar.com wordpress.com; analytics: stats.wp.com pixel.wp.com
Wix||content: wixstatic.com parastorage.com wix.com
Cloudinary||content: cloudinary.com
imgix||content: imgix.net
Spotify||content: spotify.com scdn.co
SoundCloud||content: soundcloud.com sndcdn.com
Typeform||marketing: typeform.com
Trustpilot||content: trustpilot.com
Algolia||content: algolia.net algolianet.com algolia.io
`;

const byHost = new Map();
export const ALIASES = new Map();
for (const line of LIST.trim().split('\n')) {
  const [name, aliases, services] = line.split('|');
  ALIASES.set(name, [name, ...aliases.split(',').filter(Boolean)]);
  for (const s of services.split(';')) {
    const [cat, hosts] = s.split(':').map((x) => x.trim());
    for (const h of hosts.split(/\s+/)) byHost.set(h, { company: name, cat });
  }
}

export const hostsOf = (company) => [...byHost].filter(([, x]) => x.company === company).map(([h, x]) => [h, x.cat]);

export const domainOf = (host) => getDomain(host, { allowPrivateDomains: false }) || host;

// The same address can serve different purposes, so for a few the path decides.
function byPath(host, path) {
  if (/^(www\.)?google\.[a-z.]+$/.test(host)) {
    const cat = /^\/recaptcha/.test(path) ? 'security' : /^\/(ads|pagead|ccm|rmkt|measurement|gmp)\b/.test(path) ? 'ads' : 'content';
    return { company: 'Google', cat };
  }
  if (/^(www\.)?facebook\.com$/.test(host) && /^\/(tr|privacy_sandbox)\b/.test(path)) return { company: 'Meta', cat: 'ads' };
  return null;
}

export function lookup(host, path = '/') {
  const special = byPath(host, path);
  if (special) return special;
  for (let h = host; h.includes('.'); h = h.slice(h.indexOf('.') + 1)) if (byHost.has(h)) return byHost.get(h);
  return { company: domainOf(host), cat: 'unknown' };
}
export function aliasesOf(company) {
  if (ALIASES.has(company)) return ALIASES.get(company);
  const label = company.split('.')[0];
  return label.length >= 5 ? [company, label] : [company];
}
