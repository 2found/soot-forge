// Local harness: serves the bundle with the soot-pages bundle headers and a fake
// Nest host page. Usage: node serve.mjs <folder of the app's kit: miniapp.js> [port]. Not shipped (release archives leave out tests/).
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
const kit = process.argv[2], port = Number(process.argv[3] || 8765);
if (!kit) throw new Error('name the folder of the app\'s kit (Soot repository, internal/feature/miniapps/kit)');
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const bundle = url.pathname.startsWith('/page/');
  const rel = normalize(bundle ? url.pathname.slice(6) || 'index.html' : url.pathname.replace(/^\/host\//, 'tests/')).replace(/^\/+/, '');
  if (rel.includes('..') || (!bundle && !rel.startsWith('tests/'))) { res.writeHead(404).end(); return; }
  try {
    let body = await readFile(rel.startsWith('_kit/') ? join(kit, rel.slice(5)) : join(root, rel.endsWith('/') ? rel + 'index.html' : rel));
    // The app serves the kit as one file: each `kit:include` line is the part it names.
    if (rel === '_kit/miniapp.js') for (const [line, part] of [...String(body).matchAll(/^ *\/\/ kit:include (\S+)\n/gm)]) body = String(body).replace(line, () => readFileSync(join(kit, part), 'utf8'));
    const headers = { 'Content-Type': types[extname(rel)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (bundle) headers['Content-Security-Policy'] = "default-src 'self'; connect-src 'none'; frame-ancestors 'self' tauri: http://tauri.localhost";
    res.writeHead(200, headers).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/host/host.html`));
