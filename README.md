# DataMap

A browser extension that shows which companies a website shares your data with, and whether the site respects your choices.

- **Map:** you in the middle, with a line to every other company the site contacts, and what each one is for.
- **Form warning:** tells you when your e-mail address, phone number or text goes to another company, also before you press a button.
- **Cookie question:** which tracking companies were contacted before you answered.
- **Reject test:** click "Reject all", reload, and see whether tracking really stops.
- **Privacy policy:** which of the tracking companies are not named in it.
- **Report:** a page you can save and share. It holds no typed details and no page addresses.
- **History:** which sites sent your details, and to whom. It is off until you switch it on.
- **Changes:** new tracking companies since your earlier visits, and what is new in a privacy policy since you last compared it. Needs the history.
- **Compare:** two sites from your history, side by side.
- **Blocking:** stop a company on all sites, with a switch to leave out a site that needs it.
- **Deletion request:** finds the privacy contact and writes "please delete my data" for you. You check it and send it yourself.

## Install

DataMap is not in the Chrome Web Store yet. It works in Chrome, and should also work in Edge and Brave.

1. Download this project as a ZIP and unpack it.
2. Open `chrome://extensions` and switch on "Developer mode".
3. Press "Load unpacked" and choose the `extension` folder.
4. Read the welcome page and switch DataMap on.
5. Pin DataMap to the toolbar, and reload the pages that were already open.

## Use

Open a website and press the DataMap button. The number on it is how many other companies the site has contacted.

To test the "Reject" button, click it on the site and then press "Reload page" in DataMap.

To block a company, open it in the list and press "Block", or block all hidden tracking companies of a site at once. If something on a site stops working, switch blocking off for that site in the same place.

## Blocking

- Nothing is blocked until you choose a company. Chrome then does the blocking, with rules that DataMap gives it.
- Only the tracking services of a company are blocked. Google's fonts, maps, videos, sign-in and "I am not a robot" keep working. Google Tag Manager is not blocked either, because many sites need it to work.
- A blocked company's own website keeps working. Because of that, its services can still load inside its own embedded parts, such as ads in a YouTube video on another site.
- DataMap still shows what the site tried. A site does not look better because you blocked something.
- Tracking behind the site's own address cannot be blocked, and companies that are not in the list have to be blocked one by one. A full ad blocker stops more.

## Your own data

- It reads nothing before you agree on the welcome page, and you can switch it off there again.
- Everything is checked on your computer. DataMap has no server.
- It asks for access to all websites, because it has to see what a page sends.
- To recognise your details in a request, it keeps what you type in e-mail, phone and longer text fields in memory. This is never written to disk, and it goes when you leave the site or close the tab.
- It does not read passwords, card numbers or one-time codes. It recognises these fields by their type and name, so a badly labelled field can slip through.
- The history is a list of websites you visited, so it is off by default. It holds the names of sites and companies, their privacy contact, dates and the kind of detail ("e-mail"), and short codes made from sentences of privacy policies. It does not hold what you typed or which pages you opened. It stays in your browser, skips private windows, and can be deleted at any time.
- The companies you block, and the sites you leave out, are stored in your browser, also when the history is off. Sites that you leave out in a private window are forgotten when you close Chrome.
- What you fill in for a deletion request is not stored or sent by DataMap.
- It makes a request of its own only when you press "Compare with privacy policy" or "Ask to delete my data". It then opens that policy, without your cookies.

The [privacy policy](PRIVACY.md) has the details.

## What it cannot see

- What a site does with your data on its own servers, or whether it sells it later.
- Details that were encrypted or changed in an unusual way before they were sent. It recognises plain text, base64, and MD5, SHA-1 and SHA-256 codes.
- What is inside live connections (WebSockets). It sees only which company they go to.
- Tracking that is hidden behind the site's own address.
- Requests from a site's background scripts (service workers).
- Cookie questions that are built or worded in an unusual way. It knows the words for "accept" and "reject" in several languages, but not all.

Changes and comparisons cover only the pages you opened. DataMap never checks a site in the background. A deletion request is only a request: a company may be allowed to refuse, and DataMap cannot check whether it deleted anything.

Finding nothing does not mean that a site is safe. A company that is missing from the privacy policy is a reason to look closer, not proof of a broken rule.

## The company list

The list in `extension/lib/companies.js` covers more than 100 companies and was written for this project. Other addresses are shown as "not in our list" and are not counted as tracking. Corrections are welcome.

## Tests

`npm install`, `npx playwright install chromium`, then `npm test`. The browser tests load the real extension and visit made-up websites on your own computer.

## License

MIT. The extension includes [tldts](https://github.com/remusao/tldts) (MIT), with data from the Public Suffix List (MPL 2.0).
