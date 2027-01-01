# Soot's stealth browser

Every Soot browses with it (`engine: "stealth"`, the default). It is the current
Chrome for Testing, driven by 2build's build of agent-browser, which has a small
open patch. One rule decides what it changes: **take away what automation adds,
and invent nothing.** Version, system, graphics, fonts and time zone are the
computer's own, so nothing it says can contradict something else it says.

## What it changes

| A page could see | Now | Where |
|---|---|---|
| `navigator.webdriver` | false | launch flag |
| "HeadlessChrome" in the user agent | the same user agent without it | launch flag |
| A screen smaller than the window | 1920×1080 at 2x, with a menu bar or taskbar | launch flag |
| Client hints emptied by the changed user agent | the browser's own, asked for once per version (`browserIdentity` in `adapter/launch.mjs`) | patch |
| The same gap in cross-site frames, popups and dedicated, shared and service workers | the page's identity, set before their first line runs | patch |
| `Runtime.enable`: a logged object is read by the DevTools client | never sent while browsing | patch |
| No mouse on Linux without a display | a mouse, which the Soot does move | launch flag |
| Popups let through without a click | blocked, as in any browser | patch |
| `navigator.modelContext` (experimental WebMCP) | absent | agent-browser option |

Compared property by property with a visible window of the same Chrome for
Testing on the same Mac, what remains different is a plain external monitor's:
24-bit colour, no wide gamut, 60 Hz.

`errors` and `console` still work. Chrome keeps a document's console calls and
exceptions whether or not anyone listens, and replays them when the Runtime
domain is enabled, so those two commands enable it for about a millisecond, only
when the Soot asks. An action's own answer carries no `page_errors` for that
reason; the plain engine's does.

## Measured

2026-12-27, headless, home connection, one visit each unless noted. Small
samples: a comparison on one day, not a pass rate.

| | Plain Chromium | Stealth | CloakBrowser (free build) |
|---|---|---|---|
| Browser version on macOS | 157 | 157 | 145 |
| Cloudflare practice page, macOS | 0 of 3 | 3 of 3 | 3 of 3 |
| BrowserScan | Robot | Normal | Normal |
| bot.sannysoft.com, macOS | 4 failed | none | none |
| Rebrowser detector | 5 signs | brand only (below) | none |
| A public TikTok tag page | CAPTCHA | opens | opens |

In a Linux container, with the archive `publish-browser.mjs` builds: every frame
and worker tells one identity, BrowserScan says Normal, and bot.sannysoft.com
fails one check (software graphics). **The Cloudflare practice page still blocked
it, 0 of 3**, as it did CloakBrowser. Declaring the mouse did not change that;
drawing in software is the likely reason, not a proven one.

A data-centre address was not tested; the address alone can be the reason a site
refuses.

## Known limits

- **It says Chromium, not Google Chrome.** Chrome for Testing is not Google
  Chrome (it has no Widevine, for one), so claiming the brand would be both false
  and checkable. The Rebrowser detector marks this; no site we tried refused it.
- **Servers without a graphics card** draw in software, which a page can see.
- **A CAPTCHA is the person's.** Stealth does not solve one and is not for getting
  around a refusal. Sites that accept declared agents (Web Bot Auth, signed
  requests) are the better way in where they exist.

## The patch

agent-browser with the patch belongs to 2build, whose `browser-use` skill uses the same
build: the patch, how it is built and how to move it to a new release are in
[2build/browser](https://github.com/2found/2build/tree/main/browser).
`adapter/agent-browser.json` is a copy of 2build's pin (the files of one release
and their SHA-256). `scripts/publish-browser.mjs` in 2agent downloads those files
and packs them beside the adapter. An adapter installed with npm has the unpatched
agent-browser and gets the launch flags alone.

To move to a new release: publish it from 2build, copy the pin
(`.claude/skills/browser-use/agent-browser.json`) here, and raise `agent-browser` in
`package.json` and `npm-shrinkwrap.json` to the same upstream version.

## Why not something else

- **CloakBrowser:** closed patches, an old Chromium without a key, and from 0.7 a
  licence key for every launch. An old browser that holds sign-ins is a risk.
  Profiles made with it open in ours with their cookies and storage.
- **A Chromium fork of our own:** over 100 GB and hours per platform, for five
  platforms, again at every security release. If one is ever needed, start from
  Clearcote's open patches (BSD-3-Clause).
- **fingerprint-chromium:** the source follows a version late, and there is no
  current macOS or Linux ARM build.
- **Camoufox, Lightpanda, Obscura:** the live view, screenshots and sign-in
  profiles need Chromium.
