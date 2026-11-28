'use strict';

/**
 * Local server for the static site plus POST /api/contact (the same handler Vercel runs).
 *
 *   node scripts/dev-server.js                   real Resend (needs RESEND_API_KEY in the environment)
 *   node scripts/dev-server.js --mock-resend     fake Resend: prints the email instead of sending it
 *   node scripts/dev-server.js --mock-resend --fail   fake Resend that always rejects (to see the error UI)
 *   PORT=5180 changes the port (default 5180)
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHandler } = require('../lib/contact-handler');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 5180);
const mock = process.argv.includes('--mock-resend');
const fail = process.argv.includes('--fail');

let fetchImpl = globalThis.fetch;
let env = process.env;
if (mock) {
  env = { ...process.env, RESEND_API_KEY: process.env.RESEND_API_KEY || 're_mock_key_for_local_tests' };
  fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    console.log('\n--- MOCK RESEND ---', url);
    console.log('Authorization header present:', /^Bearer .+/.test(init.headers.Authorization));
    console.log('Idempotency-Key:', init.headers['Idempotency-Key']);
    console.log(JSON.stringify({ from: body.from, to: body.to, reply_to: body.reply_to, subject: body.subject }, null, 2));
    console.log(body.text);
    await new Promise((r) => setTimeout(r, 900)); // so the loading state is visible
    if (fail) return { ok: false, status: 403, json: async () => ({ name: 'validation_error', message: 'mock failure' }) };
    return { ok: true, status: 200, json: async () => ({ id: 'mock-email-id' }) };
  };
}
const contact = createHandler({ fetchImpl, env });

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/contact') return contact(req, res);
  const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const file = path.resolve(ROOT, '.' + rel);
  const allowed = !file.startsWith(ROOT + path.sep) ? false : !/^(lib|api|scripts|tests|\.git|node_modules)([\\/]|$)/.test(path.relative(ROOT, file)) && !path.basename(file).startsWith('.env');
  if (!allowed || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`RADCON dev server: http://localhost:${PORT}  (${mock ? 'mock Resend' + (fail ? ', failing' : '') : 'real Resend'})`));
