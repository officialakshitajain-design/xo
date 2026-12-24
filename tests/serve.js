// A tiny file server for tests. It serves the app from a sub-folder, as free web hosting does.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../app');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };

export function serve(extra = {}) {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = extra[name];
    if (!file && name.startsWith('/xo/')) file = path.join(ROOT, name.slice(4) || 'index.html');
    if (!file || (!extra[name] && !file.startsWith(ROOT)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
    const { size } = fs.statSync(file);
    const type = TYPES[file.split('.').pop()] || 'application/octet-stream';
    const range = req.headers.range?.match(/bytes=(\d+)-(\d*)/);
    const from = range ? Number(range[1]) : 0;
    const to = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(range ? 206 : 200, { 'content-type': type, 'content-length': to - from + 1, 'accept-ranges': 'bytes', ...(range && { 'content-range': `bytes ${from}-${to}/${size}` }) });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, { start: from, end: to }).pipe(res);
  });
  return new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve({ url: `http://localhost:${server.address().port}`, close: () => server.close() })); });
}
