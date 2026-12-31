# Soot Forge

Plugins for Soot: the skills and tools a Soot can use, in a public catalog that
grows by pull request.

[Soot](https://trysoot.com) gives recurring work — answering visitors,
watching sources, writing, following up — to a small team of Soots that runs on
schedule and asks you only when a person is needed. Each Soot uses only the
tools you grant it. A plugin is how those skills and tools reach it.

This repository holds the plugins and the catalog. Browse them at
[trysoot.com/forge](https://trysoot.com/forge); that page is part of the Soot
website and is built from this repository's [`catalog.json`](catalog.json),
which lists every plugin with its source, tags and description.

## Find and install a plugin

Ask your coding agent:

```text
Read https://github.com/2found/soot-forge/blob/main/USAGE.md and its catalog.json. Help me find a plugin for my task, explain its source and needs, and install the plugin I choose into my Soot workspace. Verify the installation without automatically granting tools.
```

Or, inside a Soot workspace, pass the plugin's GitHub folder link to Soot:

```sh
soot add https://github.com/2found/soot-forge/tree/main/plugins/health
```

Soot records the fetched commit and content digest. For reproducible installs,
replace `main` with a reviewed full commit, or use a versioned release archive
with its SHA-256 from `SHA256SUMS`. `soot add` requires a Soot version supporting
GitHub tree links; earlier versions accept `2found/soot-forge/plugins/health`.

**Installing grants nothing.** It adds files to the workspace's plugin library;
it does not run dependency scripts, start an adapter or grant a credential.
Read the plugin README, prepare its executable if needed, then explicitly select
the plugin (for example `"plugins": ["health"]`, or `health:read` for its read
tools only) in the Soot definition and run `soot check --show`. Existing plugins
are never overwritten. Install each plugin a Soot selects.

## Every plugin

A tab shows in every team that has the plugin. The commands are offered, not started: a team
turns on the ones it wants. The table is made from the manifests and cards by
`node scripts/plugin-table.mjs`.

<!-- plugin table: node scripts/plugin-table.mjs -->
| Plugin | What it does | Tab in the team | Scheduled commands (cron) | Needs |
| --- | --- | --- | --- | --- |
| [2build](https://github.com/2found/2build) | Software workflows: plan, build, review, release (in its own repository) | – | – | – |
| [browser-use](plugins/browser-use/README.md) | The assistant opens and uses web pages like a person | – | – | settings: `SOOT_BROWSER_PERSISTENT_SOOTS`, `SOOT_BROWSER_PROFILES`, `SOOT_BROWSER_PROFILE`, `SOOT_BROWSER_PROXIES` |
| [chat-channels](plugins/chat-channels/README.md) | Puts your assistants on Telegram and Discord | – | – | – |
| [claude-code](plugins/claude-code/README.md) | Hands long jobs to Claude Code on your computer | – | – | settings: `CLAUDE_CODE_DIRS`, `CLAUDE_CODE_MAX_RUNNING`, `CLAUDE_CODE_MODEL`, `CLAUDE_CODE_EFFORT`, `CLAUDE_BIN`, `CLAUDE_CONFIG_DIR`; granted: `jobs.write` |
| [crm](plugins/crm/README.md) | A customer book: who, what they are buying, when to get back | – | followups-due `0 9,14 * * *`<br>inbox-file `*/15 * * * *`<br>pipeline-week `30 8 * * 1` | – |
| [data-pool](plugins/data-pool/README.md) | A shared library every team looks things up in, with sources | – | – | `DATA_POOL` |
| [data-pool-console](plugins/data-pool-console/README.md) | A screen to read and edit the library yourself | **Library**, in Data | – | `DATA_POOL_UI` |
| [email](plugins/email/README.md) | Sends email from your own account | – | – | `EMAIL_BINDING`; optional: `ARTIFACT_STORE` |
| [google-workspace](plugins/google-workspace/README.md) | Works with your Google Docs, Sheets and Drive | – | – | `GOOGLE_WORKSPACE_BINDING` |
| [health](plugins/health/README.md) | Tells you when a site or service of yours goes down | – | health-watch `*/10 * * * *` | settings: `HEALTH_TARGETS` |
| [image-gen](plugins/image-gen/README.md) | Makes pictures on your own machine | – | – | `IMAGE_GEN_BINDING` |
| [librarian](plugins/librarian/README.md) | Finds and writes the answers customers did not get | – | gaps-sweep `0 14 * * 1,4`<br>sources-refresh `0 8 * * 1` | – |
| [live-chat](plugins/live-chat/README.md) | The customer chats screen, and how to answer on web and in app | **Customer chats** | answers-check `0 8 * * 1` | – |
| [marketing](plugins/marketing/README.md) | A whole marketing desk: watch, write, post, measure | **Marketing** | blog-week `30 9 * * 1`<br>library-scan `*/30 * * * *`<br>measure-daily `0 6 * * *`<br>post-due `*/15 * * * *`<br>publish-week `0 10 * * 1`<br>radar-daily `0 7 * * *`<br>radar-week `30 7 * * 1`<br>release-due `*/5 * * * *`<br>replies `0 8-22/2 * * *`<br>seo-refresh `0 9 1 * *`<br>seo-week `0 8 * * 1`<br>text-daily `0 9 * * *`<br>video-import `*/10 * * * *`<br>video-week `0 11 * * 1,3,5`<br>week-review `0 9 * * 1` | optional: `PRODUCT_MARKETING_KEY`, `PRODUCT_ADMIN_KEY`, `MARKETING_HUB`, `MARKETING_CLAIM_KEY`, `GSC_GOOGLE`; settings: `PRODUCT_API_URL`, `YT_DLP_BIN`, `MVF_SKILL`, `SOOT_BROWSER_PROFILES`, `SOOT_BROWSER_PROFILE`, `MARKETING_AUTOPUBLISH_SITES`; granted: `browser.profiles.read`, `browser.profiles.report`, `jobs.read`, `tasks.send`, `tasks.read` |
| [ocr](plugins/ocr/README.md) | Gets the text out of photos and scans | – | – | `OCR_BINDING` |
| [office](plugins/office/README.md) | Reads and makes Word, Excel, PowerPoint and PDF files | – | – | optional: `OFFICE_BINDING` |
| [product](plugins/product/README.md) | A product's work, versions, code and how it is deployed | **Product** | items-watch `*/10 * * * *` | settings: `FACTORY_TEAM`; granted: `tasks.send`, `tasks.read` |
| [product-loop](plugins/product-loop/README.md) | Takes the work you chose to the computer that builds it | – | builds-pull `*/10 * * * *`<br>builds-watch `*/10 * * * *` | settings: `BUSINESS_TEAM`, `FACTORY_TEAM`, `BBS_BIN`, `BABYSIT_HOME`, `LOOP_SOOT_BIN`, `LOOP_SOOT_CONFIG`; granted: `data.read`, `data.insert`, `tasks.send`, `tasks.read` |
| [research](plugins/research/README.md) | Searches the web, reads and sums up with sources | – | – | – |
| [small-business](plugins/small-business/README.md) | A Business page: goals, pace and weekly opportunities | **Business**: Overview, How it runs, Profile | close-month `0 9 3 * *`<br>cycle-review `0 17 * * 5`<br>friday-checkin `0 16 * * 5`<br>goals-watch `0 8 * * *`<br>handoff-events `*/15 * * * *`<br>monday-pulse `0 8 * * 1`<br>niche-recheck `0 9 1 */3 *`<br>opportunities-watch `*/10 7-23 * * *`<br>opportunities-weekly `30 8 * * 1`<br>receivables-weekly `0 9 * * 2`<br>restock-weekly `0 9 * * 4`<br>review-weekly `0 8 * * 1`<br>scoreboard-weekly `15 8 * * 1`<br>weekly-commitment `0 9 * * 1`<br>weekly-digest `30 8 * * 1` | – |
| [tts](plugins/tts/README.md) | Reads text aloud into a sound file | – | – | `TTS_BINDING` |
| [vibe_cf](plugins/vibe_cf/README.md) | Shares files and puts small sites on your Cloudflare | – | – | `CF_BINDING`; optional: `ARTIFACT_STORE` |
| [video-editor](plugins/video-editor/README.md) | Cuts short videos with captions and sound | – | – | `VIDEO_BINDING`; optional: `HYPERFRAMES_BINDING` |
| [voc](plugins/voc/README.md) | A feedback book: what customers ask, report and want | – | digest-daily `0 18 * * *`<br>feedback-week `0 9 * * 1`<br>ledger-sweep `20 * * * *` | settings: `VOC_TIMEZONE` |
| [website](plugins/website/README.md) | Writes and updates your website | – | page-check `0 9 1 * *`<br>post-week `0 9 * * 3` | `WEBSITE_DATA`; optional: `WEBSITE_CMS` |
| [writing](plugins/writing/README.md) | Writes and edits in your voice | – | – | optional: `ARTIFACT_STORE` |
<!-- /plugin table -->

## Teams

One team is one product and holds every plugin the product needs. There are no teams for support,
sales or finance.

| Team | How to make it | What is in it |
| --- | --- | --- |
| A product's team | **Tạo đội** in the app, from the template [`product`](templates/product.json) | A main assistant with everything, and Tiếp khách, which answers customers and holds only what that takes. Plugins: small-business, live-chat, voc, marketing, research, writing, health. Add crm when somebody follows leads up, product-loop when the product has code of its own |
| Xưởng, the factory | [Set it up once](https://github.com/2found/2agent/blob/main/docs/factory.md); a team file cannot carry it, because it names a coding agent on your machine | The one team every product sends code, video and releases to |

[**Media workspace**](examples/media-workspace/README.md) shows the Soot definitions and host
configuration for the files, speech and video plugins below.

## Files, speech and video

| Plugin | Work it supports | Optional host service |
| --- | --- | --- |
| [Office](plugins/office/README.md) | Read/create/edit Word, Excel, PowerPoint; extract, merge, fill and render PDF | LibreOffice for conversion/layout rendering |
| [OCR](plugins/ocr/README.md) | Native PDF text first; page/image recognition when needed | DeepSeek OCR / OCR 2 image-capable endpoint |
| [Image generation](plugins/image-gen/README.md) | Local Qwen Image 2.1 Turbo Q4_K_M PNGs with file receipts | Host-owned stable-diffusion.cpp; Metal/CPU and pinned weights |
| [Text to speech](plugins/tts/README.md) | Exact narration, authorized OmniVoice voices, measured PCM WAV | Resident OmniVoice model service |
| [Google Workspace](plugins/google-workspace/README.md) | Docs, Sheets, Drive: read/edit, files, folders and exports | Scoped Google credentials |
| [Video editor](plugins/video-editor/README.md) | Planning, cuts, still motion, audio mixing, timed captions and final-frame QA | FFmpeg; optional pinned HyperFrames/Chromium |

Client dependencies are small and separately prepared. Model weights, Python
environments, browser binaries and caches stay outside the distributed plugin
tree. Installing a plugin starts none of these services. Read the individual
README and select only the needed plugins. See
[library choices and verification](docs/media-plugins.md) for measured sizes,
actual Soot/provider evidence, limitations and reproducible test commands.

The plugins are also on [trysoot.com/forge](https://trysoot.com/forge). Many came from Soot and are
now maintained here; [SOURCE.md](SOURCE.md) records each one's provenance. Go
runners build from each plugin's `runner/` module; Node owner tools include their
public wire codec. Host adapters, SDKs and reviewed application/test snapshots
remain in Soot.

## Share a plugin

Open a pull request with one of these two forms:

| Form | Your PR contains | Source ownership |
| --- | --- | --- |
| Bundled | `plugins/<id>/` and a `catalog.json` entry | Plugin changes are reviewed here |
| External repository | A `catalog.json` entry with repository, folder and commit | Plugin changes stay in your repository |

For example, **2build** keeps its plugin in `2found/2build`; Forge links to a
reviewed commit. Consumers can install directly from that GitHub folder link.
See [Contributing](CONTRIBUTING.md) for exact entries, validation and review.
Once merged, a plugin installs from `main` right away; the Forge page shows it
after the Soot website refreshes its catalog snapshot.

## Catalog and releases

`catalog.json` is the single authored list. External entries pin a full commit,
so a changed branch cannot silently change a reviewed plugin. Agents discover
plugins from it: `id`, `name`, `description`, `tags` and `source` are
machine-readable metadata. Each installed plugin has its own `soot-plugin.json`
describing skills, tools and needs. Follow [USAGE.md](USAGE.md) to turn
a catalog entry into an installation command.

A release materializes the same pinned content as one archive per catalog
entry, including linked plugins, plus SHA-256 checksums and the projected
catalog. An archive does not change the upstream ownership of a linked plugin.
Releases are cut by raising the version in `package.json` and
`package-lock.json` and pushing `main`; once that version is released, a push
that leaves it alone runs the checks and publishes nothing.
`catalog.json.version` is the schema version, not the release version.
[RELEASE.md](RELEASE.md) is the maintainer checklist and
[Contributing](CONTRIBUTING.md#automated-releases) the release policy.

The General Soot installs default plugin archives from a stable Forge release;
its 2build plugin still resolves the latest stable 2build release from upstream.
Keep a Forge release containing `browser-use`, `vibe_cf`, `office`, `ocr`, `image-gen`, `research` and `writing` available before releasing that Soot
default (`toolbox`, `soot`, `desktop-app` and `machine-lead` are not among them: the Soot runtime ≥ 0.22.0 provides them, so a preset selects them and never installs them). Source on `main` alone does not make those archives available to a
fresh installation of the app: the installer resolves the latest published stable
release. `image-gen` is installed but not selected: it needs a local diffusion
model many hosts, servers above all, cannot run, so an owner turns it on by
adding it to the Soot's `plugins`. The browser plugin also needs the host preparation in
[Browser use](plugins/browser-use/README.md): Node.js 24+ and the standalone
`soot-browser` executable on the Soot host's PATH. Plugin installation does not
install that executable or its browser dependencies.

## Develop and test

```sh
node --test scripts/*.test.mjs
node scripts/validate.mjs                         # catalog + bundled content
node scripts/plugin-table.mjs                     # the table of plugins in this file
node scripts/validate.mjs --soot /path/to/soot --remote  # all pinned content + official installer
node scripts/build.mjs 0.1.0                     # dist/, no publication
node scripts/test-plugins.mjs                      # trusted source: all Go race + plugin Node tests
# Full Python lane: prepare Office's hashed requirements outside the plugins dir,
# install FFmpeg/FFprobe and a local Arial/DejaVu font, then:
node scripts/test-plugins.mjs --python /absolute/office-runtime/bin/python --report /tmp/plugin-tests.json
```

The repository builds independently. It needs Node 22+, Python 3 and Git;
Go 1.25+ builds the optional runners. It does not require a sibling checkout.
No contributor scripts run in catalog checks or packaging; PRs use the same
read-only gate.

Runner tests execute plugin code and belong to the trusted-source CI lane.
The Python option is explicit; omitted Python and opt-in service tests are not
passes. Real provider/service journeys remain separate from hermetic tests.
See [the catalog-wide review](docs/plugin-review.md) for coverage, measured
performance changes and remaining integration prerequisites.

## License

Apache License 2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE). Third-party
code, models and data that plugins use keep their own licenses (see each plugin and
[SOURCE.md](SOURCE.md)).

Soot and Soot Forge are 2found products. **Tiny agents. Better together.**
