const assert = require('assert/strict');
const { Client, section, test, expectStatus, waitForEmail, randomEmail } = require('../helpers');
const User = require('../../models/User');
const sendEmailModule = require('../../utils/sendEmail');
const { authorize } = require('../../middleware/auth');

module.exports = (ctx) => {
  section('Auth: register, login, logout, me, forgot/reset password, roles');

  const email = randomEmail('auth');
  const password = 'Password123!';
  const newPassword = 'NewPassw0rd!';
  let client;
  let resetToken;

  test('register validates input and returns field errors', async () => {
    const res = await new Client(ctx.baseUrl).post('/auth/register', { name: '', email: 'not-an-email', password: 'weak' });
    expectStatus(res, 400);
    const fields = res.body.errors.map((e) => e.field);
    assert.deepEqual(fields.sort(), ['email', 'name', 'password']);
  });

  test('register creates a "user" (ignores role=admin), sets httpOnly cookie, hides password', async () => {
    client = new Client(ctx.baseUrl);
    const res = await client.post('/auth/register', { name: 'Auth Tester', email, password, phone: '+254 700 000000', role: 'admin' });
    expectStatus(res, 201);
    assert.equal(res.body.data.role, 'user');
    assert.equal(res.body.data.password, undefined);
    assert.equal(res.body.token, undefined, 'token must not be in the body');
    const cookie = res.rawSetCookie.find((c) => c.startsWith('token='));
    assert.ok(cookie, 'auth cookie missing');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
  });

  test('register sends the welcome email', async () => {
    const mail = await waitForEmail((m) => m.to === email && /Welcome/.test(m.subject));
    assert.match(mail.html, /EstateFlow/);
  });

  test('register rejects a duplicate email with 409', async () => {
    const res = await new Client(ctx.baseUrl).post('/auth/register', { name: 'Dup', email, password });
    expectStatus(res, 409);
  });

  test('GET /auth/me works with the cookie', async () => {
    const res = await client.get('/auth/me');
    expectStatus(res, 200);
    assert.equal(res.body.data.email, email);
  });

  test('GET /auth/me without a session returns 401', async () => {
    expectStatus(await new Client(ctx.baseUrl).get('/auth/me'), 401);
  });

  test('GET /auth/me with a forged token returns 401', async () => {
    const res = await new Client(ctx.baseUrl).get('/auth/me', { Authorization: 'Bearer abc.def.ghi' });
    expectStatus(res, 401);
  });

  test('logout clears the cookie, then /me is 401', async () => {
    expectStatus(await client.post('/auth/logout'), 200);
    expectStatus(await client.get('/auth/me'), 401);
  });

  test('login with wrong password returns 401', async () => {
    expectStatus(await new Client(ctx.baseUrl).post('/auth/login', { email, password: 'Wrong123!' }), 401);
  });

  test('login with unknown email returns 401 (same message)', async () => {
    const res = await new Client(ctx.baseUrl).post('/auth/login', { email: randomEmail('nobody'), password });
    expectStatus(res, 401);
    assert.equal(res.body.message, 'Invalid email or password');
  });

  test('login succeeds (email is case-insensitive)', async () => {
    const res = await client.post('/auth/login', { email: email.toUpperCase(), password });
    expectStatus(res, 200);
    assert.equal(res.body.data.email, email);
    expectStatus(await client.get('/auth/me'), 200);
  });

  test('auth routes send rate-limit headers', async () => {
    const res = await new Client(ctx.baseUrl).post('/auth/login', { email, password: 'x' });
    assert.ok(res.headers.get('ratelimit') || res.headers.get('ratelimit-limit'), 'missing RateLimit header');
  });

  test('forgot-password gives the same answer for unknown emails', async () => {
    const res = await new Client(ctx.baseUrl).post('/auth/forgot-password', { email: randomEmail('ghost') });
    expectStatus(res, 200);
  });

  test('forgot-password emails a reset link and stores only the token hash', async () => {
    expectStatus(await new Client(ctx.baseUrl).post('/auth/forgot-password', { email }), 200);
    const mail = await waitForEmail((m) => m.to === email && /Reset/.test(m.subject));
    resetToken = mail.text.match(/reset-password\/([a-f0-9]{64})/)[1];
    const stored = await User.findOne({ email }).select('+resetPasswordToken +resetPasswordExpire');
    assert.notEqual(stored.resetPasswordToken, resetToken);
    assert.equal(stored.resetPasswordToken.length, 64);
    const minutes = (stored.resetPasswordExpire - Date.now()) / 60000;
    assert.ok(minutes > 9 && minutes <= 10, `expiry should be 10 minutes, was ${minutes}`);
  });

  test('reset-password rejects a weak password', async () => {
    const res = await new Client(ctx.baseUrl).put(`/auth/reset-password/${resetToken}`, { password: 'short' });
    expectStatus(res, 400);
  });

  test('reset-password with a valid token updates the password and logs in', async () => {
    const c = new Client(ctx.baseUrl);
    const res = await c.put(`/auth/reset-password/${resetToken}`, { password: newPassword });
    expectStatus(res, 200);
    expectStatus(await c.get('/auth/me'), 200);
  });

  test('reset link is single use', async () => {
    const res = await new Client(ctx.baseUrl).put(`/auth/reset-password/${resetToken}`, { password: 'Another123!' });
    expectStatus(res, 400);
  });

  test('old sessions are invalid after a password reset', async () => {
    expectStatus(await client.get('/auth/me'), 401);
  });

  test('old password fails, new password works', async () => {
    expectStatus(await new Client(ctx.baseUrl).post('/auth/login', { email, password }), 401);
    expectStatus(await new Client(ctx.baseUrl).post('/auth/login', { email, password: newPassword }), 200);
  });

  test('expired reset link is rejected', async () => {
    expectStatus(await new Client(ctx.baseUrl).post('/auth/forgot-password', { email }), 200);
    const mail = await waitForEmail((m) => m.to === email && /Reset/.test(m.subject) && !m.text.includes(resetToken));
    const token = mail.text.match(/reset-password\/([a-f0-9]{64})/)[1];
    await User.updateOne({ email }, { resetPasswordExpire: new Date(Date.now() - 1000) });
    expectStatus(await new Client(ctx.baseUrl).put(`/auth/reset-password/${token}`, { password: 'Another123!' }), 400);
  });

  test('an email failure does not crash registration', async () => {
    sendEmailModule._setTransporter({ sendMail: async () => { throw new Error('SMTP down'); } });
    const origError = console.error;
    console.error = () => {};
    try {
      const res = await new Client(ctx.baseUrl).post('/auth/register', { name: 'No Mail', email: randomEmail('nomail'), password });
      expectStatus(res, 201);
      await new Promise((r) => setTimeout(r, 50));
    } finally {
      console.error = origError;
      sendEmailModule._setTransporter(undefined);
    }
  });

  test('authorize() middleware: 401 for guests, 403 for wrong role, passes for right role', () => {
    const guard = authorize('admin');
    const run = (user) => { let err; guard({ user }, {}, (e) => { err = e; }); return err; };
    assert.equal(run(undefined).statusCode, 401);
    assert.equal(run({ role: 'user' }).statusCode, 403);
    assert.equal(run({ role: 'admin' }), undefined);
  });
};
