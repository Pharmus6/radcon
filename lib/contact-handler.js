'use strict';

/**
 * RADCON contact form -> Resend.
 *
 * Runs only on the server (Vercel Node function in api/contact.js). The Resend API key is read
 * from process.env.RESEND_API_KEY and is never sent to the browser. No database is used.
 *
 * Environment variables
 *   RESEND_API_KEY   required   Resend API key (Vercel > Settings > Environment Variables)
 *   CONTACT_TO       optional   Recipient(s), comma separated. Default: radiaticonn@gmail.com
 *   CONTACT_FROM     optional   Sender. Default: RADCON <noreply@radcon.com.tr>
 *   ALLOWED_ORIGINS  optional   Extra allowed origins, comma separated
 *
 * Sender: radcon.com.tr is the verified Resend domain, so mail goes out as noreply@radcon.com.tr.
 * The visitor's address is set as Reply-To, so pressing Reply writes to the visitor.
 * Note: if CONTACT_FROM is set in Vercel it overrides this default, and it must use @radcon.com.tr.
 */

const crypto = require('node:crypto');

const DEFAULT_TO = ['radiaticonn@gmail.com'];
const DEFAULT_FROM = 'RADCON <noreply@radcon.com.tr>';
const DEFAULT_ORIGINS = ['https://radcon.com.tr', 'https://www.radcon.com.tr'];

const LIMITS = {
  nameMin: 2, nameMax: 80,
  emailMax: 254,
  messageMin: 10, messageMax: 2000,
  maxLinks: 2,
  maxBodyBytes: 10 * 1024,
};
const MIN_FILL_MS = 2500;            // a human cannot fill three fields faster than this
const RATE = { windowMs: 10 * 60 * 1000, max: 5 };   // per IP, per instance (best effort, no database)
const DEDUPE_MS = 10 * 60 * 1000;    // identical message from the same person within 10 minutes
const RESEND_TIMEOUT_MS = 8000;

const MSG = {
  method: 'Bu adrese sadece form gönderilebilir.',
  type: 'Geçersiz istek.',
  tooBig: 'Mesaj çok uzun.',
  origin: 'İstek bu siteden gelmedi.',
  tooFast: 'Lütfen formu doldurduktan birkaç saniye sonra tekrar gönder.',
  rate: 'Çok fazla deneme yaptın. Lütfen biraz bekleyip tekrar dene.',
  invalid: 'Lütfen işaretli alanları kontrol et.',
  notConfigured: 'Mesaj gönderme şu anda ayarlı değil. Lütfen e-posta ile ulaş.',
  failed: 'Mesajın gönderilemedi. Lütfen biraz sonra tekrar dene veya e-posta ile ulaş.',
  name: `İsim ${LIMITS.nameMin}-${LIMITS.nameMax} karakter olmalı.`,
  email: 'Geçerli bir e-posta adresi yaz.',
  message: `Mesaj ${LIMITS.messageMin}-${LIMITS.messageMax} karakter olmalı.`,
  links: `Mesajda en fazla ${LIMITS.maxLinks} bağlantı olabilir.`,
};

// ---------- helpers ----------
// Removes control and invisible direction characters (blocks header injection and spoofing tricks).
const STRIP = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩﻿]/g;
const oneLine = (v) => String(v ?? '').normalize('NFC').replace(STRIP, '').replace(/\s+/g, ' ').trim();
const multiLine = (v) => String(v ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(STRIP, '').replace(/\n{3,}/g, '\n\n').trim();
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
const countLinks = (s) => (s.match(/https?:\/\/|www\./gi) || []).length;
const list = (v, fallback) => {
  const items = String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
  return items.length ? items : fallback;
};

function validate(body) {
  const value = {
    name: oneLine(body.name),
    email: oneLine(body.email).toLowerCase(),
    message: multiLine(body.message),
  };
  const errors = {};
  if (value.name.length < LIMITS.nameMin || value.name.length > LIMITS.nameMax) errors.name = MSG.name;
  if (value.email.length > LIMITS.emailMax || !EMAIL_RE.test(value.email) || value.email.includes('..')) errors.email = MSG.email;
  if (value.message.length < LIMITS.messageMin || value.message.length > LIMITS.messageMax) errors.message = MSG.message;
  else if (countLinks(value.message) > LIMITS.maxLinks) errors.message = MSG.links;
  return { value, errors };
}

function buildEmail({ name, email, message }, now) {
  const when = new Date(now()).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'long', timeStyle: 'short' });
  const text = `RADCON iletişim formundan yeni mesaj\n\nİsim: ${name}\nE-posta: ${email}\nTarih: ${when}\n\nMesaj:\n${message}\n\n(Yanıtla dersen mesaj doğrudan ${email} adresine gider.)`;
  const row = (label, val) =>
    `<tr><td style="padding:6px 14px 6px 0;color:#777;font-size:13px;vertical-align:top;white-space:nowrap">${label}</td><td style="padding:6px 0;font-size:15px;color:#111">${val}</td></tr>`;
  const html =
    `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:20px">` +
    `<h2 style="margin:0 0 14px;font-size:18px;color:#111">RADCON iletişim formundan yeni mesaj</h2>` +
    `<table style="border-collapse:collapse;margin-bottom:14px">${row('İsim', escapeHtml(name))}${row('E-posta', `<a href="mailto:${escapeHtml(email)}" style="color:#d9531e">${escapeHtml(email)}</a>`)}${row('Tarih', escapeHtml(when))}</table>` +
    `<div style="white-space:pre-wrap;font-size:15px;line-height:1.55;color:#111;background:#f6f3ee;border-left:4px solid #ec5a1e;padding:12px 14px">${escapeHtml(message)}</div>` +
    `<p style="margin:14px 0 0;color:#888;font-size:12px">Yanıtla dersen mesaj doğrudan ${escapeHtml(email)} adresine gider.</p></div>`;
  return { subject: `RADCON iletişim: ${name}`.slice(0, 120), text, html };
}

async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8'));
    if (typeof req.body === 'string') return JSON.parse(req.body);
    return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > LIMITS.maxBodyBytes) throw Object.assign(new Error('too big'), { code: 'TOO_BIG' });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function clientIp(req) {
  const h = req.headers || {};
  return String(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0] || (req.socket && req.socket.remoteAddress) || 'unknown').trim();
}

function originAllowed(req, env) {
  const origin = (req.headers || {}).origin;
  if (!origin) return false;
  let host;
  try { host = new URL(origin).host; } catch { return false; }
  if (host === (req.headers || {}).host) return true;   // same site: production, previews, localhost
  const allowed = [...DEFAULT_ORIGINS, ...list(env.ALLOWED_ORIGINS, [])].map((o) => o.toLowerCase());
  return allowed.includes(origin.toLowerCase());
}

// ---------- handler factory (dependencies injectable for tests) ----------
function createHandler({ fetchImpl = globalThis.fetch, env = process.env, now = Date.now, log = console } = {}) {
  const hits = new Map();   // ip -> timestamps
  const seen = new Map();   // dedupe key -> time

  function rateLimited(ip) {
    const t = now();
    const recent = (hits.get(ip) || []).filter((x) => t - x < RATE.windowMs);
    recent.push(t);
    hits.set(ip, recent);
    if (hits.size > 2000) for (const [k, v] of hits) if (!v.some((x) => t - x < RATE.windowMs)) hits.delete(k);
    return recent.length > RATE.max;
  }

  return async function handler(req, res) {
    const send = (status, payload, headers = {}) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
      res.end(JSON.stringify(payload));
    };
    const fail = (status, error, message, extra = {}) => send(status, { ok: false, error, message, ...extra });

    if (req.method !== 'POST') return send(405, { ok: false, error: 'method_not_allowed', message: MSG.method }, { Allow: 'POST' });

    const headers = req.headers || {};
    if (!String(headers['content-type'] || '').toLowerCase().includes('application/json')) return fail(415, 'bad_type', MSG.type);
    if (Number(headers['content-length'] || 0) > LIMITS.maxBodyBytes) return fail(413, 'too_big', MSG.tooBig);
    if (!originAllowed(req, env)) return fail(403, 'bad_origin', MSG.origin);

    if (rateLimited(clientIp(req))) {
      return send(429, { ok: false, error: 'rate_limited', message: MSG.rate }, { 'Retry-After': String(RATE.windowMs / 1000) });
    }

    let body;
    try {
      body = await readBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object');
      if (JSON.stringify(body).length > LIMITS.maxBodyBytes) throw Object.assign(new Error('too big'), { code: 'TOO_BIG' });
    } catch (e) {
      return e && e.code === 'TOO_BIG' ? fail(413, 'too_big', MSG.tooBig) : fail(400, 'bad_json', MSG.type);
    }

    // Honeypot: real visitors never see or fill this field. Pretend it worked so bots learn nothing.
    if (oneLine(body.website) !== '') return send(200, { ok: true });

    const elapsed = Number(body.elapsed);
    if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) return fail(400, 'too_fast', MSG.tooFast);

    const { value, errors } = validate(body);
    if (Object.keys(errors).length) return fail(422, 'invalid', MSG.invalid, { errors });

    // Duplicate submission (double click, resend, reload): same person + same message within 10 minutes.
    const digest = crypto.createHash('sha256').update(`${value.email}\n${value.name}\n${value.message}`).digest('hex');
    const t = now();
    for (const [k, v] of seen) if (t - v > DEDUPE_MS) seen.delete(k);
    if (seen.has(digest)) return send(200, { ok: true, duplicate: true });

    if (!env.RESEND_API_KEY) {
      log.error('[contact] RESEND_API_KEY is not set');
      return fail(500, 'not_configured', MSG.notConfigured);
    }

    seen.set(digest, t);   // marked before sending so a parallel double click cannot send twice
    const email = buildEmail(value, now);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), RESEND_TIMEOUT_MS);
    try {
      const r = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        signal: ctl.signal,
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
          // Resend de-duplicates identical retries for us (one key per message per 10-minute window).
          'Idempotency-Key': `${digest}-${Math.floor(t / DEDUPE_MS)}`,
        },
        body: JSON.stringify({
          from: env.CONTACT_FROM || DEFAULT_FROM,
          to: list(env.CONTACT_TO, DEFAULT_TO),
          reply_to: value.email,
          subject: email.subject,
          text: email.text,
          html: email.html,
        }),
      });
      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        // Details go to the server log only. Never echo Resend errors or the key to the visitor.
        log.error('[contact] Resend rejected the request', { status: r.status, name: data.name, message: data.message });
        seen.delete(digest);
        return fail(502, 'send_failed', MSG.failed);
      }
      return send(200, { ok: true });
    } catch (err) {
      log.error('[contact] Resend request failed', { reason: err && err.name });
      seen.delete(digest);
      return fail(502, 'send_failed', MSG.failed);
    } finally {
      clearTimeout(timer);
    }
  };
}

module.exports = { createHandler, validate, LIMITS, MIN_FILL_MS, RATE, MSG };
