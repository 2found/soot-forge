---
name: health
description: "Inspect readiness of the configured HTTP endpoints"
---
# Inspect readiness

Call `health_probe` with `{}`. It checks every address the
team gave and returns one line per address: its name, the HTTP
status and the latency, or `unreachable`. You cannot choose the address; the
person fills it in on the plugin's page. Told that it is missing, say so.

- A 2xx status means that endpoint answers. It does not prove every subsystem
  works: a 200 from a health route does not prove database writes succeed.
- A non-2xx status, a slow answer or `unreachable` is an observation to
  report, not proof of its cause.
- `health_check` probes the same endpoints and answers one JSON object instead:
  `targets` (`name`, `status`, `null` when unreachable, `latency_ms`, `healthy`),
  `healthy` for all of them, `notify` (true only when a target is unreachable or answers 5xx) and a
  one-line `summary`. A schedule that ran it and woke you already holds that
  result: use it and do not probe again.
- One call per event is journaled; calling again in the same event replays
  that result. Fresh evidence needs a new event or the next scheduled check.
- Report evidence and an actionable next step. Do not invent a repair or retry
  on your own.
