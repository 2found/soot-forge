#!/bin/sh
# Offline checks of operator/ledger-export: a fake curl serves two pages of the old table and captures the file it writes.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin"
cat > "$tmp/bin/curl" <<'C'
#!/bin/sh
body=$(cat); method=GET; target=
while [ $# -gt 0 ]; do case "$1" in -X) method=$2; shift 2 ;; http*) target=$1; shift ;; *) shift ;; esac; done
printf '%s %s\n' "$method" "$target" >> "$CALLS"
case "$method $target" in
  *"/tables/support/query?scope=soot:empty") printf '{"rows":[],"total":0}' ;;
  *"/tables/support/query?scope=soot:desk")
    if printf '%s' "$body" | grep -q '"offset":0'; then
      printf '{"rows":[{"id":"1","ref":"FB-1","status":"open","answered":"answered","kind":"question","contact":"a@b.c","x":"drop"},{"id":"2","ref":"FB-2","status":"open","answered":"unanswered","kind":"bug"},{"id":"4","ref":"FB-4","status":"open","answered":"answered","kind":"lead","contact":"l@x.y"}],"total":4,"next_offset":3}'
    else
      printf '{"rows":[{"id":"3","ref":"FB-3","status":"done","answered":"answered","kind":"feedback"}],"total":3}'
    fi ;;
  PUT*) printf '%s' "$body" > "$FILE"; printf '{"path":"voc/ledger-import.json","size":1}' ;;
  *) printf '{"code":"not_found","error":"no"}' ;;
esac
C
chmod +x "$tmp/bin/curl"
run() { CALLS="$tmp/calls" FILE="$tmp/file.json" PATH="$tmp/bin:$PATH" SOOT_API_TOKEN=sop_test "$here/operator/ledger-export" "$@"; }
# 1. dry run: counts only, nothing written
out=$(run --dry-run)
printf '%s' "$out" | grep -q 'rows: 4  open: 3  open and already answered (closed by the import): 1  open bugs: 1' || { echo "FAIL 1: $out"; exit 1; }
[ ! -f "$tmp/file.json" ] || { echo "FAIL 1b"; exit 1; }
# 2. both pages written to the desk's own Files (soot:desk) as {rows:[…]} with only the ledger columns
run >/dev/null
jq -e '(.rows | length) == 4 and (.rows[0] | has("x") | not) and .rows[0].contact == "a@b.c"' "$tmp/file.json" >/dev/null || { echo "FAIL 2"; exit 1; }
grep -q 'PUT .*/v1/workspace/files/content?scope=soot:desk&path=voc/ledger-import.json' "$tmp/calls" || { echo "FAIL 2b"; exit 1; }
# 3. an empty table is an error that says how to name the desk
if run --scope soot:empty 2>"$tmp/err"; then echo "FAIL 3"; exit 1; fi
grep -q -- '--scope soot:<desk id>' "$tmp/err" || { echo "FAIL 3b"; exit 1; }
# 3c. --stdout prints ledger_import's input and writes nothing; the counts go to stderr
rm -f "$tmp/file.json"
run --stdout > "$tmp/out.json" 2>"$tmp/err"
jq -e '(.rows | length) == 4 and .rows[3].ref == "FB-3"' "$tmp/out.json" >/dev/null || { echo "FAIL 3c"; exit 1; }
grep -q 'rows: 4' "$tmp/err" || { echo "FAIL 3d"; exit 1; }
[ ! -f "$tmp/file.json" ] || { echo "FAIL 3e"; exit 1; }
# 4. no operator token: refused before any call
: > "$tmp/calls"
if CALLS="$tmp/calls" PATH="$tmp/bin:$PATH" SOOT_API_TOKEN= "$here/operator/ledger-export" 2>/dev/null; then echo "FAIL 4"; exit 1; fi
[ ! -s "$tmp/calls" ] || { echo "FAIL 4b"; exit 1; }
echo "ledger-export: 5 checks ok"
