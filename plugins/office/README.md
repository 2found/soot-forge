# Office

Read, create and edit Word, Excel, PowerPoint and PDF files with bounded local tools.

```sh
soot add https://github.com/2found/soot-forge/tree/main/plugins/office
# From the installed plugin directory, explicitly prepare the selected tools:
uv venv --python 3.12 /absolute/host-runtimes/office
uv pip sync --python /absolute/host-runtimes/office/bin/python --require-hashes requirements.lock
```

Python 3.12+ and uv. Native Python Office libraries, pypdf/PDFium and ReportLab. LibreOffice is optional. The runtime prepares the plugin's Python itself from `requirements.lock` on first use (credential `PYTHON_EXECUTABLE`, `from: python`, kept under `$SOOT_HOME/runtimes/python/`); it needs `uv` on PATH. A host that built its own environment sets `SOOT_PLUGIN_PYTHON` to that interpreter's absolute path instead.
Keep environments outside `plugins_dir`: Soot snapshots plugin source; virtualenv
certificates, large native libraries and runtime caches are not plugin source.
Direct and transitive client dependencies are pinned with hashes in
`requirements.lock`; installation never executes a setup script.

A Soot selects the plugin whole in `soot.json`:

```json
{"plugins": ["office"]}
```

`"office:read"` gives all skills but only the read-mode tools (`office_inspect`); the write tools (`office_compose`, `office_edit`, `office_pdf_modify`, `office_render`, `office_convert`) need the bare id.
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
PowerPoint inspection includes text inside grouped shapes. Table previews are
bounded to 30 rows × 20 columns and 500 characters per cell; inspect
`table_dimensions` for original dimensions and truncation. Word table creation
rejects invalid/non-finite or overlong cells instead of silently dropping text.
Operation IDs: `office_inspect`, `office_compose`, `office_edit`, `office_pdf_modify`, `office_render`, `office_convert`.

Credentials are declared in `soot-plugin.json` `needs`: `FILE_ROOT` comes from the workspace, `PYTHON_EXECUTABLE` from `python` (the host prepares it from the plugin's `requirements.lock`; `SOOT_PLUGIN_PYTHON` overrides), `OFFICE_BINDING` from env `SOOT_OFFICE_BINDING` (optional, only for `office_convert`).
The host grants the non-operator sources in `grants.plugins`, e.g. `"grants": {"plugins": {"office": {"credentials": {"FILE_ROOT": "workspace"}}}}` (or `soot grant office`).
A complete consumer example is in the repository
[`examples/media-workspace`](../../examples/media-workspace/); it is not inside the plugin.
Use placeholder files only in Git. Credentials and endpoint URLs are never model inputs.


## Host binding

`FILE_ROOT` is an existing absolute workspace path. Optional `OFFICE_BINDING`
(env `SOOT_OFFICE_BINDING`) JSON contains `{"libreoffice":"/absolute/path/to/soffice"}`. Native tools need no network.

See [SPEC.md](SPEC.md) for supported file and edit contracts. No binary legacy
Office, macros, arbitrary native charts, tracked-change automation or secure PDF
redaction is promised. Layout-sensitive work requires a renderer and visual QA.
