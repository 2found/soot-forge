// Soot answers in light markdown. It is built from DOM nodes only, so model or
// staff text never becomes markup, and a link must be an absolute https URL.
function inline(parent, text) {
  let at = 0;
  for (const m of text.matchAll(/\*\*([^*\n]+)\*\*|`([^`\n]+)`|\[([^\]\n]+)\]\(([^\s)]+)\)|https:\/\/[^\s<>()]*[^\s<>().,;:!?'"*]/g)) {
    if (m.index > at) parent.append(text.slice(at, m.index));
    at = m.index + m[0].length;
    let node, url = null;
    if (m[1] || m[2]) {
      node = document.createElement(m[1] ? 'strong' : 'code');
      node.textContent = m[1] || m[2];
    } else {
      try { url = new URL(m[4] || m[0]); } catch {}
      if (!url || url.protocol !== 'https:' || url.username || url.password) { parent.append(m[0]); continue; }
      node = document.createElement('a');
      node.href = url.href;
      node.target = '_blank';
      node.rel = 'noopener noreferrer nofollow';
      node.textContent = m[3] || m[0];
    }
    parent.append(node);
  }
  if (at < text.length) parent.append(text.slice(at));
}

function codeBlock(t) {
  const figure = document.createElement('div');
  figure.className = 'code-block';
  const pre = document.createElement('pre'), code = document.createElement('code');
  pre.append(code);
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'copy-code';
  copy.textContent = t('copy');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = t('copied');
    } catch {
      // No clipboard permission: select the text so the visitor can copy it.
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
      copy.textContent = t('copy_select');
    }
    setTimeout(() => { copy.textContent = t('copy'); }, 2000);
  };
  figure.append(pre, copy);
  return { figure, code };
}

const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
const tableRow = line => /^\s*\|.*\|\s*$/.test(line);
const tableRule = line => line.includes('---') && cells(line).every(c => /^:?-{3,}:?$/.test(c));

// A chat is too narrow for columns, so a markdown table is read row by row:
// the first cell names the row, every other cell is labelled by its header.
function table(head, rows) {
  const out = document.createElement('div');
  out.className = 'table';
  for (const row of rows) {
    const item = document.createElement('div');
    item.className = 'row';
    const title = document.createElement('strong');
    inline(title, row[0] || '');
    const pairs = document.createElement('dl');
    for (let i = 1; i < row.length; i++) {
      if (!row[i]) continue;
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      inline(dt, head[i] || '');
      inline(dd, row[i]);
      pairs.append(dt, dd);
    }
    item.append(title, pairs);
    out.append(item);
  }
  return out;
}

export function prose(text, t) {
  const body = document.createElement('div');
  body.className = 'prose';
  let block = null, kind = '', code = null;
  const lines = text.split('\n');
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n];
    // A fenced block is a command or config to copy: keep it verbatim, never as markup.
    if (/^\s*```/.test(line)) {
      if (code) { code = null; kind = ''; continue; }
      const fenced = codeBlock(t); code = fenced.code; body.append(fenced.figure); kind = 'code';
      continue;
    }
    if (code) { code.textContent += (code.textContent ? '\n' : '') + line; continue; }
    if (tableRow(line) && tableRule(lines[n + 1] || '')) {
      const head = cells(line), rows = [];
      for (n += 2; n < lines.length && tableRow(lines[n]); n++) rows.push(cells(lines[n]));
      n--;
      body.append(table(head, rows));
      kind = '';
      continue;
    }
    const item = /^\s*(?:[-*\u2022]|(\d{1,3})[.)])\s+(.*)$/.exec(line), heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (!line.trim()) {
      kind = '';
    } else if (item) {
      const list = item[1] ? 'ol' : 'ul';
      if (kind !== list) {
        block = document.createElement(list);
        if (item[1] && item[1] !== '1') block.start = Number(item[1]);
        body.append(block);
        kind = list;
      }
      const li = document.createElement('li');
      inline(li, item[2]);
      block.append(li);
    } else if (heading) {
      block = document.createElement('p');
      const strong = document.createElement('strong');
      inline(strong, heading[1]);
      block.append(strong);
      body.append(block);
      kind = '';
    } else {
      if (kind === 'p') block.append('\n');
      else { block = document.createElement('p'); body.append(block); kind = 'p'; }
      inline(block, line);
    }
  }
  return body;
}
