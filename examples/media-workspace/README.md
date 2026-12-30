# Consumer setup: media workspace

Copy this example into your own workspace, rename `deployment.example.json` to
`deployment.json` and install only the plugins you need with `soot add --config
deployment.json`. This example intentionally contains Soot definitions and host
configuration **outside** distributable plugins. Installation grants nothing;
`grants.plugins` is the one place the host grants what each plugin's `needs` ask
for, and each Soot's `plugins` selects whole plugins. Remove unused Soots and
grants. Add the `toolbox` plugin if the Soot needs to author specs rather than
consume supplied files.

Each host environment variable below is read only by the tools of the plugin that
declares it in `needs`:

- `PYTHON_EXECUTABLE` is `from: python`: the runtime prepares it from each
  plugin's `requirements.lock` with `uv`, and no grant is needed. Optional
  `SOOT_PLUGIN_PYTHON`: absolute path of a host-built interpreter
  **outside plugins_dir**, shared by the media plugins, used instead.
- `FILE_ROOT` is granted as `workspace`: each Soot works in its own workspace
  folder (use separate Soots for unrelated tenants).
- `SOOT_OFFICE_BINDING`: optional converter binding JSON for `office`.
- `SOOT_OCR_BINDING`: DeepSeek OCR endpoint JSON.
- `SOOT_TTS_BINDING`: OmniVoice endpoint/voice allowlist JSON.
- `SOOT_VIDEO_BINDING`: absolute FFmpeg/FFprobe executable JSON;
  `SOOT_HYPERFRAMES_BINDING` is optional.
- `SOOT_IMAGE_GEN_BINDING`: host sd-cli, pinned Qwen Turbo Q4_K_M weights,
  shared lock and memory-budget JSON from the image-gen README. Installation
  never downloads weights or builds/starts inference.
- `GOOGLE_WORKSPACE_BINDING`: scoped Google credential JSON, entered per Soot in
  the app (`from: operator`), so it has no grant here.

See each installed plugin README for exact binding shapes and explicit dependency
preparation. Prefer host credential files in production rather than literal
values or shell history. Never store real `.env`, tokens or model/provider
credentials here. `soot check --show --secrets` proves local availability, not
remote API success. Missing Google/OCR setup is a blocker for those operations.

Provider/model are deliberately omitted: inherit the operator's Soot settings
and existing Devin/Codex login. `soot serve --config deployment.json` runs an
owned local runtime; `soot run --config deployment.json --soot office "..."`
uses the real host provider. No publication/release is implied.
