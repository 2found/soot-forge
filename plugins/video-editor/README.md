# Video editor

Plan and produce short videos with FFmpeg, measured audio, safe captions and optional HyperFrames motion.

One skill, `video_editor_video`, carries the whole flow. A marketing video for your own
product (hooks, Micro Fish pretest, per-platform files) is the 2build `marketing-video`
skill; a Soot drives it through the marketing plugin's `marketing-video` skill, which queues
the result in Hàng đợi. Both render with the same pinned HyperFrames.

```sh
soot add https://github.com/2found/soot-forge/tree/main/plugins/video-editor
# From the installed plugin directory, explicitly prepare the selected tools:
uv venv --python 3.12 /absolute/host-runtimes/video-editor
uv pip sync --python /absolute/host-runtimes/video-editor/bin/python --require-hashes requirements.lock
```

Python 3.12+ and uv. Pillow plus separately installed FFmpeg/FFprobe. HyperFrames/Chromium are optional. The runtime prepares the plugin's Python itself from `requirements.lock` on first use (credential `PYTHON_EXECUTABLE`, `from: python`, kept under `$SOOT_HOME/runtimes/python/`); it needs `uv` on PATH. A host that built its own environment sets `SOOT_PLUGIN_PYTHON` to that interpreter's absolute path instead.
Keep environments outside `plugins_dir`: Soot snapshots plugin source; virtualenv
certificates, large native libraries and runtime caches are not plugin source.
Direct and transitive client dependencies are pinned with hashes in
`requirements.lock`; installation never executes a setup script.

A Soot selects the plugin whole in `soot.json`:

```json
{"plugins": ["video-editor"]}
```

`"video-editor:read"` gives all skills but only the read-mode tools (`video-editor_probe` and `video-editor_validate`); the write tools (`video-editor_render`, `video-editor_contact_sheet`, `video-editor_hyperframes`) need the bare id.
Then run `soot check --show --secrets`. Provider/model settings remain host-owned.
To author JSON specs, also select the `toolbox` plugin if needed; there is
no implicit dependency or grant.

All files are relative to a host-bound absolute `FILE_ROOT`. Each output must
be new, and its parent must already exist. Traversal, hidden paths and symlinks
are rejected. New artifacts are privately staged and atomically published with
SHA-256/byte receipts. This is path validation, not an OS sandbox. The tool uses
the public `soot/v1` stdin envelope and fixed argv; no model-controlled shell.
Dependency setup is an operator action; `soot add` and tools never install it.

See each [skill](skills/) for workflow, limitations and operation semantics.
Validation probes repeated assets once per invocation, keyed by path, size and
mtime; there is no persistent stale metadata cache. CLI stdout is capped at
2 MiB while running. On failure/timeout, the runner terminates its process group,
including child encoders/browsers (Linux/macOS). Probe metadata rejects non-finite
duration and oversized picture dimensions before decoding.
Operation IDs: `video-editor_probe`, `video-editor_validate`, `video-editor_render`, `video-editor_contact_sheet`, `video-editor_hyperframes`.

Credentials are declared in `soot-plugin.json` `needs`: `FILE_ROOT` comes from the workspace, `PYTHON_EXECUTABLE` from `python` (the host prepares it from the plugin's `requirements.lock`; `SOOT_PLUGIN_PYTHON` overrides), `VIDEO_BINDING` from env `SOOT_VIDEO_BINDING`.
The host grants the non-operator sources in `grants.plugins`, e.g. `"grants": {"plugins": {"video-editor": {"credentials": {"FILE_ROOT": "workspace"}}}}` (or `soot grant video-editor`).
A complete consumer example is in the repository
[`examples/media-workspace`](../../examples/media-workspace/); it is not inside the plugin.
Use placeholder files only in Git. Credentials and endpoint URLs are never model inputs.


## Host executables and optional motion

Bind `VIDEO_BINDING` to `{"ffmpeg":"/absolute/path/to/ffmpeg",
"ffprobe":"/absolute/path/to/ffprobe"}`. FFmpeg must support libx264 and libass
for the supplied caption pipeline. Fonts/assets are user-provided local files.
Read [SPEC.md](SPEC.md) before authoring timelines. Do not install MoviePy,
PyTorch or Chromium for the basic editor.

For optional HTML motion, explicitly install reviewed HyperFrames 0.8.153 (the version 2build
`marketing-video` renders with, so the Mac runs one HyperFrames) and
its lockfile outside the plugin's distributed tree:

```sh
# Copy the pinned operator dependency files outside plugins_dir.
mkdir -p /absolute/host-runtimes/hyperframes
cp operator/hyperframes/package*.json /absolute/host-runtimes/hyperframes/
npm ci --prefix /absolute/host-runtimes/hyperframes --ignore-scripts
# Run the operator-controlled dependency preparation documented by upstream
# if this platform needs sharp/browser binaries; not through a model tool.
```

The included operator npm lock pins the optional CLI; `node_modules` never ships.
Set env `SOOT_HYPERFRAMES_BINDING` (credential `HYPERFRAMES_BINDING`, optional) to absolute `node` and installed CLI `cli` paths.
Optional absolute `ffmpeg`, `ffprobe` and `browser` executable paths are passed
to upstream's corresponding `HYPERFRAMES_*_PATH` settings. Use those bindings
on hosts whose executables are outside the minimal tool PATH.
The operator must also install compatible Chromium according to upstream. The
CLI is about 33 MiB unpacked before dependencies/browser, so it is optional.
Its commands may execute the authored project's JS and create local QA/history
files. Only use authorized projects on an appropriately isolated host.

The upstream [HyperFrames skills](https://github.com/heygen-com/hyperframes)
remain authoritative. This plugin's original planning/production guidance adapts
the source-fidelity, measured-audio and QA lessons of the local TikTok skills;
it does not vendor personal voice settings, Lohi brand assets or private paths.
No posting, publishing or cloud render operation is granted.
