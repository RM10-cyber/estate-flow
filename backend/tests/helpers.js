// Tiny HTTP client with a per-client cookie jar (so httpOnly auth cookies work like a browser).
class Client {
  constructor(baseUrl, name = 'client') {
    this.baseUrl = baseUrl;
    this.name = name;
    this.cookies = {};
  }

  cookieHeader() {
    return Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ');
  }

  storeCookies(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const c of list) {
      const [pair, ...attrs] = c.split(';');
      const idx = pair.indexOf('=');
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      const expired = attrs.some((a) => /expires=thu, 01 jan 1970/i.test(a)) || val === '';
      if (expired) delete this.cookies[key];
      else this.cookies[key] = val;
    }
  }

  async request(method, path, body, extraHeaders = {}) {
    const headers = { ...extraHeaders };
    if (Object.keys(this.cookies).length) headers.Cookie = this.cookieHeader();
    let payload;
    if (body !== undefined) {
      if (typeof body === 'string') payload = body;
      else payload = JSON.stringify(body);
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    }
    const res = await fetch(this.baseUrl + path, { method, headers, body: payload, redirect: 'manual' });
    this.storeCookies(res);
    const type = res.headers.get('content-type') || '';
    let data;
    if (type.includes('application/json')) data = await res.json();
    else if (type.includes('text/') ) data = await res.text();
    else data = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, body: data, rawSetCookie: res.headers.getSetCookie?.() || [] };
  }

  get(p, h) { return this.request('GET', p, undefined, h); }
  post(p, b, h) { return this.request('POST', p, b, h); }
  put(p, b, h) { return this.request('PUT', p, b, h); }
  del(p, b, h) { return this.request('DELETE', p, b, h); }
}

// Minimal sequential test registry.
const tests = [];
function section(name) { tests.push({ section: name }); }
function test(name, fn) { tests.push({ name, fn }); }

function expectStatus(res, status, label = '') {
  if (res.status !== status) {
    const detail = typeof res.body === 'object' && !Buffer.isBuffer(res.body) ? JSON.stringify(res.body) : String(res.body).slice(0, 300);
    throw new Error(`${label}expected HTTP ${status}, got ${res.status}: ${detail}`);
  }
}

// Next date (YYYY-MM-DD, Nairobi calendar) at least `minDays` ahead that is not a Sunday.
function futureDate(minDays = 2) {
  const d = new Date(Date.now() + 3 * 3600 * 1000); // shift to UTC+3 calendar
  d.setUTCDate(d.getUTCDate() + minDays);
  while (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Emails are sent in the background; poll the in-memory outbox for a matching message.
async function waitForEmail(predicate, timeoutMs = 3000) {
  const { outbox } = require('../utils/sendEmail');
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const found = outbox.find(predicate);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('Expected email was not sent');
}

const randomEmail = (prefix = 'user') => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.local`;

// Creates an account with the given role directly in the DB, logs in over HTTP, returns { client, user }.
async function loginAs(ctx, role, name) {
  const User = require('../models/User');
  const email = randomEmail(role);
  const user = await User.create({ name: name || `Test ${role}`, email, password: 'Password123!', role, phone: '+254711000000' });
  const client = new Client(ctx.baseUrl, role);
  const res = await client.post('/auth/login', { email, password: 'Password123!' });
  expectStatus(res, 200, `login as ${role}: `);
  return { client, user };
}

module.exports = { Client, tests, section, test, expectStatus, futureDate, waitForEmail, randomEmail, loginAs };
