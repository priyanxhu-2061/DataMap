# Chrome Web Store: what to fill in

Copy each block into the field with the same name. The names in the dashboard can differ a little.

## Store listing

**Name and summary** come from the extension itself.

**Category:** Privacy & Security

**Language:** English

**Description**

```
DataMap shows which companies a website shares your data with, and whether the site respects your choices.

WHAT YOU SEE
• A map with you in the middle and a line to every other company the site contacts, with what each one is for.
• A warning when your e-mail address, phone number or a longer text that you type goes to another company, also before you press a button.
• Which tracking companies were contacted before you answered the cookie question.
• Whether tracking goes on after you clicked "Reject all".
• Which tracking companies the privacy policy does not name.

WHAT YOU CAN DO
• Block a company on all sites, with an off switch for each site.
• Keep a history, see what changed since your last visit, and compare two sites. The history is off until you switch it on.
• Get a ready-made request to delete your data. You check it and send it yourself.
• Save a report.

YOUR OWN DATA
DataMap has to look at your browsing to do this. It reads the requests that websites send, e-mail addresses, phone numbers and longer texts that you type, when you press a button, and parts of the page such as the cookie question and the privacy policy. It asks for your agreement first and reads nothing before that. All of it stays on your computer. DataMap has no server, no account and no advertising. The code is open: https://github.com/priyanxhu-2061/DataMap

WHAT IT CANNOT DO
DataMap sees what your browser sends. It cannot see what a site does with your data on its own servers, and it does not find every kind of tracking. Finding nothing does not mean that a site is safe. It is not a full ad blocker.
```

**Graphics** (in `store/images`)

- Store icon: `extension/icons/128.png`
- Screenshots, in this order: `1-map.png`, `2-form-warning.png`, `3-reject-test.png`, `4-blocking.png`, `5-compare.png`
- Small promo tile: `small-promo-440x280.png`
- Marquee promo tile (optional): `marquee-1400x560.png`

**Homepage URL:** https://github.com/priyanxhu-2061/DataMap

**Support URL:** https://github.com/priyanxhu-2061/DataMap/issues

**Mature content:** No

## Privacy

**Single purpose**

```
DataMap shows users which companies a website shares their data with and whether the site respects their choices, and lets them act on it by blocking those companies or asking the site to delete their data.
```

**Why webRequest**

```
DataMap watches the requests of the page in the open tab to list the companies a site contacts, when it contacts them, and whether something the user typed is in a request. It only observes. This is the core of the extension and works only after the user agrees on the welcome page.
```

**Why storage**

```
Saves the user's agreement, the companies they block, the sites where blocking is off and, only if the user switches it on, a history of site and company names. The results of open tabs are kept in session storage, which is in memory. Nothing is sent anywhere.
```

**Why declarativeNetRequestWithHostAccess**

```
Blocks requests to the companies that the user chose to block, and leaves out the sites where the user switched blocking off. Nothing is blocked by default.
```

**Why host permissions (all websites)**

```
The user can check any website, and sites contact many different companies whose addresses are not known in advance. DataMap has to see the requests of the page to list them, and has to run on the page to notice when typed details are passed on and how the cookie question is answered. It does nothing before the user agrees on the welcome page.
```

**Remote code:** No, I am not using remote code.

**Data usage:** tick these four.

- Personally identifiable information (e-mail addresses and phone numbers that are typed on sites)
- Web history (sites that are visited)
- User activity (button presses and typing)
- Website content (cookie question, privacy policy)

Google asks developers to disclose data that stays on the user's computer as well. If the form says clearly that it is only about data that leaves the computer, choose "I do not collect any user data" instead. When in doubt, tick the four.

**Certifications:** all three are true for DataMap. Read them before you tick them.

**Privacy policy URL:** https://github.com/priyanxhu-2061/DataMap/blob/main/PRIVACY.md

## Notes for the reviewer

```
After the installation a welcome page opens. Press "I agree, switch DataMap on". Before that, the extension does nothing.
Then open any news or shopping website and press the DataMap button in the toolbar. No account is needed.
To see blocking, open a company in the list, press "Block", and reload the page.
```

## Making the files again

- Pictures: `node store/make-images.mjs`. They show the real extension on a made-up shop.
- Package: a ZIP of what is inside the `extension` folder, with `manifest.json` at the top level. Raise the version in `manifest.json` for every upload.
