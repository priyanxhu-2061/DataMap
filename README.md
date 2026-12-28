# DataMap

A browser extension that shows which companies a website shares your data with, and whether the site respects your choices.

- **Map:** you in the middle, with a line to every other company the site contacts, and what each one is for.
- **Form warning:** tells you when your e-mail address, phone number or text goes to another company, also before you press a button.
- **Cookie question:** which tracking companies were contacted before you answered.
- **Reject test:** click "Reject all", reload, and see whether tracking really stops.
- **Privacy policy:** which of the tracking companies are not named in it.
- **Report:** a page you can save and share. It holds no typed details and no page addresses.

## Install

DataMap is not in the Chrome Web Store yet. It works in Chrome, and should also work in Edge and Brave.

1. Download this project as a ZIP and unpack it.
2. Open `chrome://extensions` and switch on "Developer mode".
3. Press "Load unpacked" and choose the `extension` folder.
4. Pin DataMap to the toolbar, and reload the pages that were already open.

## Use

Open a website and press the DataMap button. The number on it is how many other companies the site has contacted.

To test the "Reject" button, click it on the site and then press "Reload page" in DataMap.

## Your own data

- Everything is checked on your computer. DataMap has no server.
- It asks for access to all websites, because it has to see what a page sends.
- To recognise your details in a request, it keeps what you type in e-mail, phone and longer text fields in memory. This is never written to disk, and it goes when you leave the site or close the tab.
- It does not read passwords, card numbers or one-time codes. It recognises these fields by their type and name, so a badly labelled field can slip through.
- It makes a request of its own only when you press "Compare with privacy policy". It then opens that policy, without your cookies.

## What it cannot see

- What a site does with your data on its own servers, or whether it sells it later.
- Details that were encrypted or changed in an unusual way before they were sent. It recognises plain text, base64, and MD5, SHA-1 and SHA-256 codes.
- What is inside live connections (WebSockets). It sees only which company they go to.
- Tracking that is hidden behind the site's own address.
- Requests from a site's background scripts (service workers).
- Cookie questions that are built or worded in an unusual way. It knows the words for "accept" and "reject" in several languages, but not all.

Finding nothing does not mean that a site is safe. A company that is missing from the privacy policy is a reason to look closer, not proof of a broken rule.

## The company list

The list in `extension/lib/companies.js` covers more than 100 companies and was written for this project. Other addresses are shown as "not in our list" and are not counted as tracking. Corrections are welcome.

## Tests

`npm install`, `npx playwright install chromium`, then `npm test`. The browser tests load the real extension and visit made-up websites on your own computer.

## License

MIT. The extension includes [tldts](https://github.com/remusao/tldts) (MIT), with data from the Public Suffix List (MPL 2.0).
