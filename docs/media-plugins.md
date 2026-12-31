# Office and media plugins: choices and verification

Reviewed on 2026-10-10. `google-workspace` and `video-editor` were reviewed with them and left the catalog
after 0.41.0; the record below keeps their results. These plugins provide working, bounded tools and
production guidance. Installation is separate from dependency preparation,
plugin selection and credential grants. No release or publication is
performed by this work.

## Library choices

The selection favors editable files, practical platform support, predictable
installation and a small client. It does not claim one library is best for
every document or that a dedicated OCR model always beats GPT/Claude.

| Plugin | Selected client/runtime | Prepared client footprint on macOS arm64 / Python 3.12 |
| --- | --- | --- |
| Office | python-docx 1.2.0, openpyxl 3.1.5, python-pptx 1.0.2, pypdf 6.20.0, pypdfium2 5.14.0, ReportLab 5.0.1, Pillow 12.3.0, defusedxml 0.7.1 | 64 MiB |
| OCR | pypdfium2 5.14.0 and Pillow 12.3.0; separate DeepSeek OCR service | 23 MiB |
| Text to speech | Python standard library HTTP/WAV client; separate OmniVoice service | No third-party client packages |

Footprints are rounded `du` measurements of prepared `site-packages`, including
transitive dependencies. They exclude Python itself, uv's cache, executables,
models and browser packages; other platforms/builds differ. Each client has a
complete hash-pinned uv lock. The optional model environment has separate
platform-dependent Torch requirements and is not represented as a small client.

**Office:** [python-docx](https://python-docx.readthedocs.io/en/latest/),
[openpyxl](https://openpyxl.readthedocs.io/en/stable/) and
[python-pptx](https://python-pptx.readthedocs.io/en/latest/) work with editable
Open XML without a licensed Office process. openpyxl is used in streaming mode
for inspection; formulas remain formulas or existing cached values, with no
claim of recalculation. XML protections include defusedxml and bounded ZIP
expansion. Native libraries preserve practical text/style workflows; they do
not promise complete Word layout, macros, tracked changes or arbitrary charts.

[pypdf](https://pypdf.readthedocs.io/en/stable/) handles PDF text/forms/page
operations, ReportLab creates PDFs with an explicitly supplied Unicode font,
and [PDFium](https://github.com/pypdfium2-team/pypdfium2) provides real raster
rendering. This avoids making a full office suite mandatory. PDFium's permissive
licensing was a selection factor; PyMuPDF is capable but uses
[AGPL/commercial licensing](https://pymupdf.readthedocs.io/en/latest/faq/index.html).
Dependencies retain their own licenses. Optional LibreOffice handles conversion
on a prepared host, with visual review required for layout-sensitive delivery.

**OCR:** preserve native text first, then use DeepSeek OCR for images, sparse or
broken text layers, or a deliberate forced pass after visual comparison. The
text-layer heuristic is not a quality score. The thin client sends bounded
rasterized pages to an image-capable OpenAI-compatible endpoint, checks
completion and writes provenance-marked Markdown without invented confidence.
The generic DeepSeek chat API is not this model service.

Reviewed [DeepSeek OCR 2](https://github.com/deepseek-ai/DeepSeek-OCR-2) source:
`2f3699ebbb96fa8af32212e8c170f2cc28730fad`. Its model/runtime is operated
separately. Upstream [vLLM support](https://docs.vllm.ai/en/latest/api/vllm/model_executor/models/deepseek_ocr2/)
owns serving compatibility. This work does not pretend the older offline CUDA
scripts provide a REST API or ship Torch/vLLM/model weights in every Soot tool.

**Speech:** [OmniVoice](https://github.com/k2-fsa/OmniVoice), reviewed source
`08be0b4ccbac3e13e374e86fbfead4b4cac343e2`, runs once in a resident service.
The client enforces the bound voice allowlist and exact requested text, checks
actual PCM frame extent and publishes a new WAV with sample-derived duration
and text/file hashes. No automatic engine or voice substitution. An optional
loopback server uses official `omnivoice==0.2.1`; platform-specific Torch and
model preparation remain operator work. That server implementation's full
weight-backed execution is separate from the native-service test below.

## Preparation and repeatable tests

The runtime prepares each plugin's dependencies itself: the `PYTHON_EXECUTABLE`
need is `from: python`, an interpreter built with `uv` from the plugin's
`requirements.lock` on first use under `$SOOT_HOME/runtimes/python/` (never
inside the plugin: Soot snapshots plugin source, and a virtualenv there is both too
large and can contain certificate keys the snapshot rejects). A host that
prepared its own environment sets `SOOT_PLUGIN_PYTHON` to the absolute
interpreter, for every plugin.
The wrapper uses isolated Python mode and only imports its own shipped support.

The [consumer example](../examples/media-workspace/README.md) contains placeholder
host configuration outside distributable plugin roots. Specs are authored through
separately selected workspace file tools; there is no implicit toolbox grant.
Models, reference voices, fonts and credentials are prepared by the host.

```sh
node --test scripts/*.test.mjs
node scripts/validate.mjs --soot /absolute/path/to/soot --remote
/absolute/host-runtimes/office/bin/python scripts/test-media.py
```

The Python suite requires a local Arial or DejaVu Sans font.
Missing prerequisites fail explicitly. It exercises actual Office/PDF files;
OCR/TTS HTTP responses are fixtures, not vendor inference evidence.

Opt-in real Soot/provider journeys run only when explicitly invoked:

```sh
node scripts/live-media.mjs --soot /absolute/path/to/soot \
  --output /absolute/new-evidence-directory --provider devin --model swe-2 \
  --tts-url http://127.0.0.1:8042 --voice AUTHORIZED_VOICE
```

Use an existing authorized Devin or Codex provider; no login credentials are
shipped or acquired by the test. An optional flag binds an OCR credential
file. Test state and runtime logs remain outside plugin roots. Runtime logs
are private vendor diagnostics; publish only reviewed, sanitized evidence.

The journey materializes release-like archives, installs with `soot add`,
prepares separate locked environments, runs `soot check`, starts an owned local
runtime and uses real provider-driven tools. It requires actual public tool
events, expected outputs and independent artifact checks; a model's prose alone
cannot make it pass. Negative lanes require actual tool-failure events.

## Verified scope and remaining prerequisites

The [sanitized verification record](media-plugins-verification.json) records
16 passing Node tests, 38 passing Python regression tests, 25 catalog entries,
11 real Soot/Devin lanes plus a final Soot motion iteration, public tool-event
counts and file/archive/source hashes. Negative lanes include deliberately
blocked missing/expired-service cases; those are not live vendor success claims.
Reviewed source archives are reproducible and about 11–38 KB compressed each;
client environments and optional engines are not included in those bytes.

Local verification used `soot dev` at runtime identity
`756a14dfdd8dcdf5d46fcafd17985e10bab47c0c` / Go 1.26.5, built from the existing
local checkout without changes to Soot core, and the real Devin `swe-2` provider.
This identifies the executable; the existing checkout was not represented as a
clean released commit. Local test evidence includes each archive's SHA-256 and
public tool events.

| Area | Evidence | Scope limit |
| --- | --- | --- |
| Official installation/configuration | All five plugins installed with `soot add`; complete catalog validation includes 25 entries and pinned external content | No publishing/release performed |
| Office/PDF | Real Soot created and inspected DOCX/XLSX/PPTX/PDF and rasterized PDF; independent readers checked Vietnamese text, tables, numbers and formulas | LibreOffice unavailable; conversion not live-tested |
| OCR | Real Soot native extraction and scan routing; missing model service produced an actual blocked tool result; forced raster/HTTP/completion covered by regression tests | No live DeepSeek endpoint; scan accuracy remains unverified |
| OmniVoice | Real Soot called a resident host service performing native OmniVoice GGUF Q8_0 inference on Apple Metal; PCM duration/hash inspected | Full shipped Python server model load and human listening are not established by this test |
| FFmpeg video | Actual H.264/AAC exports, dimensions/duration checks and decoded contact sheets; optional chain adopts the actual OmniVoice WAV | Manual phrase captions are not claimed as word alignment; final listening is separate |
| HyperFrames | Actual local CLI/browser check and MP4 render, plus optional real Soot tool lane | No cloud/posting; decoded-frame inspection required |
| Google Docs (historical `google-doc`) | Expired token exercised through real Soot; transport tests cover tab reads, exports, guarded writes, deduplication and unknown effects | No authorized Google document/account available; live reads/mutations not verified |

PDF and FFmpeg contact sheets were visually inspected for Vietnamese glyphs,
content and safe placement. Measurements and automated ASR do not replace human
listening or prove that all future documents preserve layout. Supply an OCR
service and an authorized Google test document to complete those vendor lanes.
Independent Whisper screening preserved the main Vietnamese sentence in both
the source WAV and final MP4, but rendered the brand name differently. That is
flagged for human listening, not reported as verified verbatim speech. The final
HyperFrames review executed lint/runtime/layout/contrast audits; its separate
motion audit was disabled, which was explicitly reported by the real Soot.
