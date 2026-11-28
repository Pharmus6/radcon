'use strict';

// Run with: npm test   (node --test tests/)
// Resend is replaced by a fake fetch, so nothing is ever sent and no API key is needed.

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHandler, LIMITS, MIN_FILL_MS, RATE } = require('../lib/contact-handler');

const KEY = 're_test_key_must_never_leak';
const ORIGIN = 'https://radcon.com.tr';

function makeRes() {
  const res = { headers: {}, statusCode: 0, body: '' };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.end = (b) => { res.body = b || ''; res.done = true; };
  Object.defineProperty(res, 'json', { get: () => JSON.parse(res.body) });
  return res;
}

function makeReq({ method = 'POST', body, headers = {}, ip = '1.2.3.4' } = {}) {
  return {
    method,
    headers: { 'content-type': 'application/json', origin: ORIGIN, host: 'radcon.com.tr', 'x-real-ip': ip, ...headers },
    body,
  };
}

const goodBody = (over = {}) => ({
  name: 'Ayşe Yılmaz',
  email: 'ayse@example.com',
  message: 'Merhaba, stant başvurusu hakkında bilgi almak istiyorum.',
  website: '',
  elapsed: 9000,
  ...over,
});

function setup({ env = {}, fetchImpl } = {}) {
  const calls = [];
  const fakeFetch = fetchImpl || (async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return { ok: true, status: 200, json: async () => ({ id: 'abc' }) }; });
  const logs = [];
  const wrapped = async (url, init) => { if (!fetchImpl) return fakeFetch(url, init); calls.push({ url, init }); return fakeFetch(url, init); };
  let t = 1_700_000_000_000;
  const handler = createHandler({
    fetchImpl: wrapped,
    env: { RESEND_API_KEY: KEY, ...env },
    now: () => t,
    log: { error: (...a) => logs.push(a) },
  });
  return { handler, calls, logs, advance: (ms) => { t += ms; } };
}

async function post(h, body, extra) {
  const res = makeRes();
  await h(makeReq({ body, ...extra }), res);
  return res;
}

test('valid submission is sent to Resend with the right content', async () => {
  const { handler, calls } = setup();
  const res = await post(handler, goodBody());
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json, { ok: true });
  assert.equal(calls.length, 1);
  const { url, init, body } = calls[0];
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, `Bearer ${KEY}`);
  assert.deepEqual(body.to, ['radiaticonn@gmail.com']);
  assert.equal(body.from, 'RADCON <noreply@radcon.com.tr>');          // verified domain sender
  assert.ok(!/resend\.dev/.test(body.from));
  assert.equal(body.reply_to, 'ayse@example.com');
  assert.match(body.subject, /Ayşe Yılmaz/);
  for (const part of [body.text, body.html]) {
    assert.match(part, /Ayşe Yılmaz/);
    assert.match(part, /ayse@example\.com/);
    assert.match(part, /stant başvurusu/);
  }
  assert.ok(init.headers['Idempotency-Key'].length > 32);
});

test('the API key is never present in anything returned to the visitor', async () => {
  const { handler } = setup();
  for (const res of [await post(handler, goodBody()), await post(handler, goodBody({ name: '' })), await post(handler, goodBody(), { method: 'GET' })]) {
    assert.ok(!res.body.includes(KEY));
    assert.ok(!JSON.stringify(res.headers).includes(KEY));
  }
});

test('CONTACT_TO and CONTACT_FROM can be overridden once the domain is verified', async () => {
  const { handler, calls } = setup({ env: { CONTACT_FROM: 'RADCON <iletisim@radcon.com.tr>', CONTACT_TO: 'a@x.com, b@x.com' } });
  await post(handler, goodBody());
  assert.equal(calls[0].body.from, 'RADCON <iletisim@radcon.com.tr>');
  assert.deepEqual(calls[0].body.to, ['a@x.com', 'b@x.com']);
});

test('user input is HTML-escaped in the email', async () => {
  const { handler, calls } = setup();
  await post(handler, goodBody({ name: 'Eve <script>alert(1)</script>', message: 'Merhaba <img src=x onerror=alert(1)> "tırnak" & ' }));
  const html = calls[0].body.html;
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img'));
  assert.match(html, /&lt;script&gt;/);
});

test('header injection through name/email is neutralised (no line breaks reach the subject)', async () => {
  const { handler, calls } = setup();
  const res = await post(handler, goodBody({ name: 'Ali\r\nBcc: evil@x.com' }));
  assert.equal(res.statusCode, 200);
  assert.ok(!/[\r\n]/.test(calls[0].body.subject));
  const bad = await post(handler, goodBody({ email: 'a@x.com\nBcc: evil@x.com' }), { ip: '9.9.9.9' });
  assert.equal(bad.statusCode, 422);
});

test('validation: missing, too short, too long, bad email, too many links', async () => {
  const { handler, calls } = setup();
  const cases = [
    [{ name: '' }, 'name'], [{ name: 'A' }, 'name'], [{ name: 'x'.repeat(LIMITS.nameMax + 1) }, 'name'],
    [{ email: '' }, 'email'], [{ email: 'not-an-email' }, 'email'], [{ email: 'a@b' }, 'email'], [{ email: 'a..b@x.com' }, 'email'],
    [{ message: '' }, 'message'], [{ message: 'kısa' }, 'message'], [{ message: 'x'.repeat(LIMITS.messageMax + 1) }, 'message'],
    [{ message: 'bak http://a.com ve http://b.com ve https://c.com hemen tıkla' }, 'message'],
  ];
  let n = 0;
  for (const [over, field] of cases) {
    const res = await post(handler, goodBody(over), { ip: `10.0.0.${n++}` });
    assert.equal(res.statusCode, 422, JSON.stringify(over).slice(0, 60));
    assert.ok(res.json.errors[field], field);
  }
  assert.equal(calls.length, 0);
});

test('non-string values and non-object bodies are rejected without crashing', async () => {
  const { handler, calls } = setup();
  assert.equal((await post(handler, goodBody({ name: { a: 1 }, email: ['x'], message: 5 }))).statusCode, 422);
  assert.equal((await post(handler, 'just a string', { ip: '8.8.8.1' })).statusCode, 400);
  assert.equal((await post(handler, [1, 2], { ip: '8.8.8.2' })).statusCode, 400);
  assert.equal((await post(handler, '{broken json', { ip: '8.8.8.3' })).statusCode, 400);
  assert.equal(calls.length, 0);
});

test('honeypot: bots get a fake success and nothing is sent', async () => {
  const { handler, calls } = setup();
  const res = await post(handler, goodBody({ website: 'http://spam.example' }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json, { ok: true });
  assert.equal(calls.length, 0);
});

test('submitting faster than a human can (or without a timing value) is refused', async () => {
  const { handler, calls } = setup();
  assert.equal((await post(handler, goodBody({ elapsed: MIN_FILL_MS - 1 }))).statusCode, 400);
  assert.equal((await post(handler, goodBody({ elapsed: undefined }), { ip: '5.5.5.5' })).statusCode, 400);
  assert.equal((await post(handler, goodBody({ elapsed: 'abc' }), { ip: '5.5.5.6' })).statusCode, 400);
  assert.equal(calls.length, 0);
});

test('origin check: other sites are refused, own host and radcon.com.tr are allowed', async () => {
  const { handler } = setup();
  assert.equal((await post(handler, goodBody(), { headers: { origin: 'https://evil.example' } })).statusCode, 403);
  assert.equal((await post(handler, goodBody(), { headers: { origin: undefined }, ip: '2.2.2.2' })).statusCode, 403);
  assert.equal((await post(handler, goodBody(), { headers: { origin: 'https://radcon-abc.vercel.app', host: 'radcon-abc.vercel.app' }, ip: '2.2.2.3' })).statusCode, 200);
  assert.equal((await post(handler, goodBody({ email: 'b@example.com' }), { headers: { origin: 'https://www.radcon.com.tr', host: 'x.vercel.app' }, ip: '2.2.2.4' })).statusCode, 200);
});

test('only POST with a JSON content type is accepted', async () => {
  const { handler } = setup();
  const get = await post(handler, undefined, { method: 'GET' });
  assert.equal(get.statusCode, 405);
  assert.equal(get.headers.allow, 'POST');
  assert.equal((await post(handler, goodBody(), { headers: { 'content-type': 'text/plain' } })).statusCode, 415);
});

test('oversized bodies are refused', async () => {
  const { handler, calls } = setup();
  assert.equal((await post(handler, goodBody(), { headers: { 'content-length': String(LIMITS.maxBodyBytes + 1) } })).statusCode, 413);
  assert.equal((await post(handler, goodBody({ message: 'x'.repeat(20000) }), { ip: '3.3.3.3' })).statusCode, 413);
  assert.equal(calls.length, 0);
});

test('duplicate submission: the same message is sent once, then accepted as a duplicate', async () => {
  const { handler, calls, advance } = setup();
  const first = await post(handler, goodBody());
  const second = await post(handler, goodBody());
  assert.deepEqual(first.json, { ok: true });
  assert.deepEqual(second.json, { ok: true, duplicate: true });
  assert.equal(calls.length, 1);
  advance(11 * 60 * 1000);                       // after the window the same text may be sent again
  assert.equal((await post(handler, goodBody())).statusCode, 200);
  assert.equal(calls.length, 2);
});

test('duplicate submission: two parallel clicks send only one email', async () => {
  const { handler, calls } = setup({ fetchImpl: async () => { await new Promise((r) => setTimeout(r, 40)); return { ok: true, status: 200, json: async () => ({}) }; } });
  const [a, b] = await Promise.all([post(handler, goodBody()), post(handler, goodBody())]);
  assert.equal(calls.length, 1);
  assert.deepEqual([a.json.duplicate, b.json.duplicate].sort(), [true, undefined]);
});

test('rate limit: the 6th request from one IP in 10 minutes gets 429, a different IP is unaffected', async () => {
  const { handler, advance } = setup();
  for (let i = 0; i < RATE.max; i++) assert.equal((await post(handler, goodBody({ email: `u${i}@example.com` }), { ip: '7.7.7.7' })).statusCode, 200);
  const blocked = await post(handler, goodBody({ email: 'late@example.com' }), { ip: '7.7.7.7' });
  assert.equal(blocked.statusCode, 429);
  assert.ok(blocked.headers['retry-after']);
  assert.equal((await post(handler, goodBody({ email: 'other@example.com' }), { ip: '7.7.7.8' })).statusCode, 200);
  advance(RATE.windowMs + 1000);
  assert.equal((await post(handler, goodBody({ email: 'again@example.com' }), { ip: '7.7.7.7' })).statusCode, 200);
});

test('Resend rejecting the request (for example an unverified sender) gives a safe error and allows a retry', async () => {
  let ok = false;
  const { handler, logs, calls } = setup({ fetchImpl: async () => ok ? { ok: true, status: 200, json: async () => ({}) } : { ok: false, status: 403, json: async () => ({ name: 'validation_error', message: 'You can only send testing emails to your own email address' }) } });
  const failed = await post(handler, goodBody());
  assert.equal(failed.statusCode, 502);
  assert.equal(failed.json.error, 'send_failed');
  assert.ok(!failed.body.includes('testing emails'));   // provider details stay in the server log
  assert.ok(!failed.body.includes(KEY));
  assert.equal(logs.length, 1);
  assert.ok(!JSON.stringify(logs).includes(KEY));
  ok = true;
  const retry = await post(handler, goodBody());                      // same message can be retried after a failure...
  assert.equal(retry.statusCode, 200);
  assert.equal(retry.json.duplicate, undefined);                      // ...and is really sent, not treated as a duplicate
  assert.equal(calls.length, 2);
});

test('network failure or timeout towards Resend gives a safe error', async () => {
  const { handler } = setup({ fetchImpl: async () => { throw Object.assign(new Error('boom'), { name: 'TypeError' }); } });
  const res = await post(handler, goodBody());
  assert.equal(res.statusCode, 502);
  assert.equal(res.json.error, 'send_failed');
});

test('missing RESEND_API_KEY returns a configuration error, not a crash', async () => {
  const { handler, calls, logs } = setup({ env: { RESEND_API_KEY: '' } });
  const res = await post(handler, goodBody());
  assert.equal(res.statusCode, 500);
  assert.equal(res.json.error, 'not_configured');
  assert.equal(calls.length, 0);
  assert.equal(logs.length, 1);
});

test('the browser script does not contain any Resend key or API call', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const f of ['script.js', 'index.html']) {
    const text = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!/re_[A-Za-z0-9_]{16,}/.test(text), `${f} contains something that looks like a Resend key`);
    assert.ok(!/api\.resend\.com/.test(text), `${f} calls Resend directly`);
    assert.ok(!/RESEND_API_KEY/.test(text), `${f} mentions the key variable`);
  }
});
