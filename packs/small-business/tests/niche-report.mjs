// Reads a niche-audit report.md the way the recheck does: the scorecard table, the evidence ids it cites and the
// closing verdict line, and says whether they agree (knockouts, counts, evidence ids, the levels rule).
const CRITERIA = ['Market growth', 'Product timing', 'Real use', 'Brand gap', 'Identity hook', 'Early adopters', 'Content hook', 'One-person make path', 'Willingness to pay', 'Margin'];
const KNOCKOUT = ['Market growth', 'Product timing', 'One-person make path'];

export function parseReport(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    const m = /^\|\s*([^|]+?)\s*\|\s*(strong|ok|weak|unknown)\s*\|\s*(measured|observed|inferred|unknown|-)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*$/i.exec(line);
    if (m) rows.push({ criterion: m[1], score: m[2].toLowerCase(), level: m[3].toLowerCase(), evidence: m[4], ids: [...m[5].matchAll(/E\d+/g)].map(x => x[0]) });
  }
  const verdicts = [...text.matchAll(/^Verdict:\s*(.+)$/gm)].map(m => m[1].trim());
  return { rows, verdict: verdicts.at(-1) ?? null };
}

export function evidenceIds(evidenceText) {
  return new Set([...evidenceText.matchAll(/^- (E\d+) ·/gm)].map(m => m[1]));
}

// Problems found; an empty list means the report agrees with itself.
export function checkAudit(report, evidence) {
  const out = [];
  const { rows, verdict } = parseReport(report);
  if (!verdict) return ['no Verdict line'];
  const m = /^AUDITED\((?:[^:()]+: )?(GO|WATCH|DROP), strong=(\d+) ok=(\d+) weak=(\d+) unknown=(\d+)\)$/.exec(verdict);
  if (!m) return ['verdict grammar: ' + verdict];
  const [, v, strong, ok, weak, unknown] = m;
  const count = s => rows.filter(r => r.score === s).length;
  if (rows.length !== CRITERIA.length) out.push(`scorecard has ${rows.length} rows, want ${CRITERIA.length}`);
  for (const c of CRITERIA) if (!rows.some(r => r.criterion.toLowerCase() === c.toLowerCase())) out.push('missing criterion ' + c);
  if ([count('strong'), count('ok'), count('weak'), count('unknown')].join() !== [strong, ok, weak, unknown].join()) out.push('verdict counts differ from the scorecard');
  const knock = rows.filter(r => KNOCKOUT.some(k => k.toLowerCase() === r.criterion.toLowerCase()) && r.score === 'weak');
  const brand = rows.find(r => /brand gap/i.test(r.criterion));
  const brandKnock = brand && brand.score === 'weak' && /\b(5\d|6\d|7\d|8\d|9\d|100)\s*%/.test(brand.evidence) && Number(/(\d+)\s*%/.exec(brand.evidence)?.[1]) > 50;
  if ((knock.length || brandKnock) && v !== 'DROP') out.push(`a knockout (${knock.map(k => k.criterion).join(', ') || 'brand gap'}) but verdict ${v}`);
  const wtp = rows.find(r => /willingness/i.test(r.criterion));
  if (v === 'GO' && (!wtp || !['strong', 'ok'].includes(wtp.score) || wtp.level === 'inferred')) out.push('GO needs willingness to pay at least ok on measured or observed evidence');
  if (v === 'GO' && rows.every(r => r.level === 'inferred' || r.score === 'unknown')) out.push('GO resting only on inferred evidence');
  const ids = evidenceIds(evidence);
  for (const r of rows) {
    if (r.score !== 'unknown' && !r.ids.length) out.push(`${r.criterion}: no evidence id`);
    for (const id of r.ids) if (!ids.has(id)) out.push(`${r.criterion}: ${id} not in the evidence log`);
  }
  return out;
}
