# Live chat Sheets plugin

Reusable Google Sheets sink for public Live chat transcripts. Optional integration for the website Live chat in Soot Nest (the [`website-chat`](../website-chat/) plugin). Installing it does not start a worker or grant Google access. The host selects the `live-chat-sheets` plugin for an owner configurator, installs the Node dependencies, then explicitly adds a tenant-scoped binding to the host-owned gateway. The adapter owns ingress, OAuth, vault and durable export queue; Soot retains canonical conversation history.

What Soots, plugins, grants and teams are is in the Soot guide (the `soot-domain` skill, which ships with the Soot runtime); this plugin is kept separate from it on purpose: it needs `google-auth-library`, and the default install stays light.

`tools/client.mjs` is the fixed-endpoint Google Sheets client used by the adapter. `tools/control.mjs` is a scoped executable SDK tool (tools `view` read, `action` write); `NO_CODE_URL` (the complete `/admin/control` endpoint URL) and `NO_CODE_TOKEN` are operator credentials declared in `soot-plugin.json` `needs` and entered per Soot in Nest, or bound by a deployment `credentials` entry with `operations`. No model-supplied URLs or Google secrets are accepted.

Run `pnpm install --frozen-lockfile && pnpm test` here. No real Google call is made by the tests. A live credentialed write/read/permission-revocation check is a separate release gate.

OAuth currently uses `https://www.googleapis.com/auth/spreadsheets` for a pasted existing file. This permits Sheets access across the consented account. A `drive.file` + Picker flow would narrow file access but is not implemented; do not advertise that boundary. Google documents [scope behavior](https://developers.google.com/workspace/sheets/api/scopes). Service-account deployments can narrow access by sharing only the intended file.

Owner tools use the bundled `sdk/` public wire codec; there is no private npm or sibling dependency. Installing never grants owner access or starts the gateway/export worker.

This plugin does not bundle a gateway; the host must provide one implementing its control protocol.

Owner control replies are capped at 60 KiB with one 12-second deadline and no
redirects/retries. Lost/invalid mutation replies and HTTP 5xx/408 exit 2: inspect
the stable request ID before retrying. Google response bodies are limited to
1 MiB; RAW writes accept at most 2,000 rows / 16,000 scalar cells, bounded text
and finite numbers. Google transport/auth requests have 12-second timeouts.
The Google SDK version is pinned in both manifest and frozen lockfile.
