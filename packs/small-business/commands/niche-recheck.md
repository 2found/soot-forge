---
description: Re-check a niche-audit report every quarter - same, better or worse, and the verdict again
argument-hint: "[report path]"
soot:
  repeat: "0 9 1 */3 *"
  product: optional
---
Load the niche-audit skill and run `recheck` on the report named in this task's text (the path under niche-audit/ in storage). Re-read each signal with a date, mark each criterion same, better or worse, and judge the verdict again. When the verdict changes, propose a draft goal update on the direction that report backed and tell the person in one line; when it does not, give one line for the next Monday pulse and nothing else. Never activate a goal, never buy or post.
