# Soot x Claude Code

Hands long creative or coding work to a **Claude Code session on your own machine**, running a strong model
(Opus, high effort) on your Claude subscription instead of the API. A Soot (a cheaper model) starts the session, a
tool-only schedule watches it, and the result chains into the next tool with no model call. First use: making a
marketing video with the 2build `marketing-video` skill.

The plugin runs `claude -p --output-format stream-json --verbose --dangerously-skip-permissions` in a folder you allow,
unattended, in a detached process. Nothing here holds a credential; the only thing it talks to is the Soot runtime on this
machine (see "Background jobs in Nest").

## Setup (on the machine that runs the session)

1. **Log in to Claude Code once, interactively:** run `claude` in a terminal and sign in with your subscription. The
   plugin never sets an API key: it passes only `PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`, `LANG`, `LC_ALL`, `TMPDIR`,
   `TERM` and `CLAUDE_CONFIG_DIR` (if set) to Claude Code. No `ANTHROPIC_API_KEY`, no `*_KEY`, `*_TOKEN` or `SOOT_*`.
2. Set these in Nest (the plugin's settings), all optional except the first:

| name | meaning |
| --- | --- |
| `CLAUDE_CODE_DIRS` | **Required.** Absolute folders, separated by `:`. A job's `dir` must exist and be inside one (symlinks resolved). Unset: `start` answers `not_configured`. |
| `CLAUDE_BIN` | Absolute path of `claude`. Default: `claude` on `PATH`, then `~/.local/bin/claude`. |
| `CLAUDE_CODE_MODEL` | Default model (`opus`). |
| `CLAUDE_CODE_EFFORT` | Default effort: `low`, `medium`, `high` (default), `xhigh` or `max`. |
| `CLAUDE_CODE_MAX_RUNNING` | Sessions at once, 1 to 8 (default 1). Over it `start` answers `{started: false, waiting: "busy", key, title, running}`: nothing started, and a chain goes on to the step that records it. |
| `CLAUDE_CONFIG_DIR` | Claude Code's own config folder, when you keep it somewhere else. |

## Tools

| tool | mode | what it does |
| --- | --- | --- |
| `start` | write | `{key, title, dir, prompt, model?, effort?, timeout_min?}` (timeout 5 to 720, default 240). One session per `key`: a running job with that key is answered (`already: true`). Writes `jobs/<id>/` under the plugin's state, adds an unattended footer to the prompt that names the `result.json` path, starts a detached runner. Answers `{started, id, key, title, log, result_path}`; over `CLAUDE_CODE_MAX_RUNNING`, `{started: false, waiting: "busy", key, title, running}`. |
| `jobs` | read | `{key?, state?, limit?}`, newest first: state (`running`, `done`, `failed`, `timed_out`, `stopped`), minutes, `cost_usd`, `num_turns`, `usage`, `last_text`, `result` (at most 4 KiB), `error`, log path. A runner that disappeared reads `failed` (`runner_gone`). Writes nothing. |
| `stop` | write | `{id}`: kills the session's process group, records `stopped`. `watch` does not report a stop. |
| `watch` | write | `{key_prefix?, emit?}` for a tool-only schedule. One finished, not yet reported job per call, oldest first. Nothing finished: `{done: true, running: n}`. Success: `emit: "result"` answers the session's `result.json` verbatim, `emit: "job"` (default) answers `{job, result}`. Failure, timeout, a missing or invalid result or `ok: false`: with `emit: "job"`, `{notify: true, job: {id, key, title, state, error, last_text}}`, so the next tool records the failure; with `emit: "result"`, `{ok: false, notify: true, job}`, which ends the chain. Also ends jobs whose runner died or outlived their timeout, and deletes job folders that ended more than 14 days ago. |

A session writes its result to the path in its prompt footer: one JSON object, or `{"ok": false, "error": "..."}`.
The brief says what shape the next tool needs.

## Schedules

Watch finished videos and hand each result to the marketing plugin (a tool-only schedule, no model):

```json
{
  "every": "10m",
  "tool": {"plugin": "claude-code", "name": "watch", "input": {"key_prefix": "video-", "emit": "job"}},
  "then": [{"plugin": "marketing", "tool": "video_import", "input_from": "previous"}],
  "wake_when": {"notify": true}
}
```

`emit: "job"` hands a failed job on as `{notify: true, job}` (its `state` and `error` say it failed), so `video_import`
records it as failed in the marketing ledger and then answers `{ok: false, notify: true}`: the fire fails loudly and
wakes the Soot. Nothing finished answers `{done: true}` and the chain stops quietly. `emit: "result"` still works for
an import that only takes the session's result; a failure then ends the chain at `watch`.

Start one video a day: a chain from the marketing brief into `start`, then into the ledger (the brief answers `done`
or the complete `start` input `{key, title, dir, prompt}`):

```json
{
  "every": "1d",
  "tool": {"plugin": "marketing", "name": "video_brief", "input": {"product": "acme", "maker": "claude-code"}},
  "then": [
    {"plugin": "claude-code", "tool": "start", "input_from": "previous"},
    {"plugin": "marketing", "tool": "video_job", "input_from": "previous"}
  ]
}
```

Put the day in `key` (`video-2026-11-24`) so each day is its own session and a repeated run is answered, never doubled.
A busy answer (`waiting: "busy"`) reaches `video_job`, which frees the brief's slot so the next fire tries again.

## Background jobs in Nest

The plugin declares `needs.runtime: ["jobs.write"]`. Once the host grants it (`soot grant claude-code`, Nest **Cấp quyền**),
the runtime gives each `start`, `stop` and `watch` call `SOOT_RUNTIME_URL` and `SOOT_RUNTIME_TOKEN`, and the job shows
as a card in the chat that started it (a tool-only schedule's job lands in that schedule's conversation):

- `start` registers the job after it spawns it (keyed by the job's id, so a repeat is the same card) and answers
  `runtime_job: {id, conversation_id}`. `watch` registers a running job the runtime has not seen (one started before the
  grant, or while the runtime was down), sends one line of the session's last words (at most 200 characters) when it
  changed, and sends the end once: `done` (with the `result.json` path), or `failed` / `timed_out` / `stopped` with a
  reason (`exit_nonzero`, `timed_out`, `runner_gone`, `no_result`, `result_invalid`, `reported_failure`, `stopped`) and the
  one-line reason. `stop` ends the card at once.
- It is a courtesy and never part of the job. With no grant, an old runtime, a refused scope or a runtime that is down, the
  job runs and reports exactly as before: `start` answers `runtime_job_error: <code>` (`unreachable`, `timeout`,
  `not_supported`, `scope_denied`) and nothing else changes. An end the runtime could not take is sent by a later `watch`
  for up to a day. The runtime token is the call's own: it is never written to the job folder or passed to the session.
- `runtime-end.json` and `runtime-progress.json` in a job's folder say what the runtime already has.

## Files and limits

- Job folders live under the plugin's state (`$SOOT_PLUGIN_STATE/jobs/<id>/`): `job.json`, `prompt.md`, `log.jsonl`
  (stream-json), `stderr.log`, `result.json`, `exit.json`. `start` and `watch` delete a folder whose job ended more than 14 days ago; a running job's folder
  is never deleted. Copy what you want to keep (the marketing ledger keeps each job's id, title and outcome).
- The session runs with permission checks off, in `dir`, as you. Keep `CLAUDE_CODE_DIRS` narrow. Briefs should say never to
  publish, post, commit or push unless wanted; the skill teaches the Soot to write that.
- The timeout kills the session's whole process group (claude and what it started).
- macOS and Linux (process groups). A session needs the machine awake.
