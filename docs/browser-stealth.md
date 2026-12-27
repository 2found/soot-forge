# The stealth engine: what was compared, and why Soot has its own

Measured 2026-12-27 with agent-browser 0.45.1, headless, on a home connection.
Small samples: read them as a comparison on one day, not as a pass rate.

| | Plain Chromium | `stealth` | CloakBrowser | Clearcote (open build) |
|---|---|---|---|---|
| Browser version, macOS / Linux | 157 / 159 | 157 / 159 | 145 / 146 | not tried / 151 |
| BrowserScan | Robot | Normal | Normal | Normal |
| bot.sannysoft.com, macOS | 4 failed | none | none | not tried |
| bot.sannysoft.com, Linux container | 5 failed | 1 failed (software graphics) | none | none |
| Cloudflare practice page, macOS | 0 of 3 | 3 of 3 | 3 of 3 | not tried |
| Cloudflare practice page, Linux container | blocked | blocked | blocked | blocked |
| Rebrowser detector | 5 signs | `Runtime.enable` | none | user agent |
| A public TikTok tag page, macOS | CAPTCHA | opens | opens | not tried |

The container had software graphics and one visit per browser. A data-centre
address was not tested.

## What was decided

- **Chrome for Testing with two launch settings** (`stealthArgs` in
  `adapter/launch.mjs`). It did as well as CloakBrowser on every page above but
  one check, and it is always the current Chromium. It hides the signs of
  automation and invents nothing: version, system and graphics are the real ones.
- **Not CloakBrowser for new work.** Its source patches are closed, the free
  build it still offers without a key is Chromium 145 on macOS and 146 on Linux,
  and from 0.7 each launch needs a licence key. An old browser that holds
  sign-ins is a security risk.
- **Not a Chromium fork of our own.** A checkout and build takes over 100 GB and
  hours per platform, for five platforms, again at every security release.
- **If a fork is ever needed,** start from Clearcote's open patches (BSD-3-Clause,
  readable, with signed builds) rather than from nothing. It has one maintainer
  and had no current macOS build on this date.
- **Not Lightpanda, Obscura or a Firefox build.** The live view, screenshots and
  sign-in profiles need Chromium.

## Known gap

agent-browser sends `Runtime.enable`, and a page can notice it. The fix belongs
there: its pull request 2974 (open on this date) answers the call locally. Take
it when it is released. Changing the user agent through
`AGENT_BROWSER_USER_AGENT` is not a substitute for the launch flag: it empties
the client hints, which is itself a sign.

Stealth never solves a CAPTCHA and is not for getting around a refusal: the
person passes the check in the live browser. Sites that accept declared agents
(Web Bot Auth, signed requests) are the better way in where they exist.
