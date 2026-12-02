import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createApp } from './src/app.js';
import { openStore } from './src/store.js';

const clock = { now: () => new Date().toISOString() };
const ids = { next: (prefix) => `${prefix}_${randomUUID()}` };
const app = createApp({ db: openStore(), clock, ids });

createServer((req, res) => {
  let raw = '';
  req.on('data', (part) => { raw += part; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://localhost');
    const query = Object.fromEntries(url.searchParams);
    let body;
    try { body = raw ? JSON.parse(raw) : {}; }
    catch { res.writeHead(400).end('{"error":{"code":"bad_request"}}'); return; }
    const out = app.handle({
      method: req.method, path: url.pathname, query, headers: req.headers, body,
    });
    res.writeHead(out.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(out.body));
  });
}).listen(4000);
