# Contract fixtures (copy)

Verbatim copies of files in `docs/contracts/channel-adapter/fixtures/` of the
Soot repository (`2found/2agent`), digest `9bb30ce059f2bc21`. Only the ones the
Telegram and Discord adapter plays: those named `app-*`, `browser` and
`binding-*` are for other clients. These tests never read a sibling checkout:
when the contract changes, copy the files again and put the new digest here.
Fake secrets in `secret-samples.json` carry the `⟨⟩` split marker.

The digest is the first 16 hex characters of the SHA-256 of the `shasum -a 256`
listing of every file here except this one, in byte order;
`test/places.test.mjs` checks it:

```sh
cd test/fixtures && export LC_ALL=C \
  && for f in *; do [ "$f" = CONTRACT.md ] || shasum -a 256 "$f"; done | shasum -a 256 | cut -c1-16
```
