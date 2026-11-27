const assert = require('assert/strict');
const { Client, section, test, expectStatus, futureDate, waitForEmail, loginAs } = require('../helpers');
const config = require('../../config');
const Viewing = require('../../models/Viewing');
const { outbox } = require('../../utils/sendEmail');
const mpesa = require('../../utils/mpesa');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForPayment(id, statuses = ['paid', 'failed'], timeoutMs = 8000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const v = await Viewing.findById(id).lean();
    if (statuses.includes(v.fee.paymentStatus)) return v;
    await wait(50);
  }
  throw new Error(`payment of ${id} did not reach ${statuses.join('/')} in ${timeoutMs} ms`);
}

module.exports = (ctx) => {
  section('Viewing fee with M-Pesa (mock STK push, callback, idempotency, expiry)');

  const guest = () => new Client(ctx.baseUrl);
  const agentAlerts = () => outbox.filter((m) => m.to === p.agent.user.email && /New viewing request/.test(m.subject)).length;
  const date = futureDate(10);
  let p; let other; let paidId; let failId; let saved; let agentAlertsBefore;

  test('setup: VIEWING_FEE=500, mock mode, 1.5 s mock delay', async () => {
    p = ctx.prop;
    other = await loginAs(ctx, 'user', 'Other Payer');
    saved = { fee: config.viewing.fee, mock: config.mpesa.mock, delay: config.mpesa.mockDelayMs };
    config.viewing.fee = 500;
    config.mpesa.mock = true;
    config.mpesa.mockDelayMs = 1500;
  });

  test('phone numbers are normalised to 2547XXXXXXXX / 2541XXXXXXXX', async () => {
    assert.equal(mpesa.normalizePhone('0712 345 678'), '254712345678');
    assert.equal(mpesa.normalizePhone('+254712345678'), '254712345678');
    assert.equal(mpesa.normalizePhone('254112345678'), '254112345678');
    assert.equal(mpesa.normalizePhone('712345678'), '254712345678');
    assert.equal(mpesa.normalizePhone('0812345678'), null);
    assert.equal(mpesa.normalizePhone('12345'), null);
    assert.match(mpesa.timestamp(), /^\d{14}$/);
  });

  test('availability reports the fee; booking creates a pending payment', async () => {
    const a = await guest().get(`/properties/${p.ids.villa}/availability?date=${date}`);
    assert.equal(a.body.data.viewingFee, 500);
    agentAlertsBefore = agentAlerts();
    const res = await p.user.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '14:00-15:00' });
    expectStatus(res, 201);
    assert.equal(res.body.data.fee.amount, 500);
    assert.equal(res.body.data.fee.paymentStatus, 'pending');
    assert.match(res.body.message, /pay the viewing fee/i);
    paidId = res.body.data._id;
  });

  test('the agent is NOT alerted before payment; user email asks to pay', async () => {
    const userMail = await waitForEmail((m) => m.to === p.user.user.email && /Viewing requested/.test(m.subject) && /M-Pesa/.test(m.text));
    assert.match(userMail.text, /KES 500/);
    await wait(150);
    assert.equal(agentAlerts(), agentAlertsBefore);
  });

  test('agent cannot confirm an unpaid viewing (400)', async () => {
    const res = await p.agent.client.put(`/viewings/${paidId}/status`, { status: 'confirmed' });
    expectStatus(res, 400);
    assert.match(res.body.message, /fee has not been paid/);
  });

  test('pay: guest 401, other user 403, bad phone 400 with field error', async () => {
    expectStatus(await guest().post(`/viewings/${paidId}/pay`, { phone: '0712345678' }), 401);
    expectStatus(await other.client.post(`/viewings/${paidId}/pay`, { phone: '0712345678' }), 403);
    const bad = await p.user.client.post(`/viewings/${paidId}/pay`, { phone: '12345' });
    expectStatus(bad, 400);
    assert.equal(bad.body.errors[0].field, 'phone');
  });

  test('STK push (mock) -> callback marks the viewing paid with a receipt', async () => {
    const res = await p.user.client.post(`/viewings/${paidId}/pay`, { phone: '0712 345 678' });
    expectStatus(res, 200);
    assert.equal(res.body.data.mock, true);
    assert.equal(res.body.data.phone, '254712345678');
    assert.match(res.body.data.checkoutRequestId, /^ws_CO_MOCK_/);
    const again = await p.user.client.post(`/viewings/${paidId}/pay`, { phone: '0712345678' });
    expectStatus(again, 409); // one prompt at a time
    const v = await waitForPayment(paidId);
    assert.equal(v.fee.paymentStatus, 'paid');
    assert.match(v.fee.mpesa.receiptNumber, /^MCK[0-9A-F]{7}$/);
    assert.ok(v.fee.paidAt);
  });

  test('after payment: receipt email to the user and the request goes to the agent', async () => {
    await waitForEmail((m) => m.to === p.user.user.email && /Payment received/.test(m.subject));
    await waitForEmail(() => agentAlerts() === agentAlertsBefore + 1);
    const get = await p.user.client.get(`/viewings/${paidId}`);
    assert.equal(get.body.data.fee.paymentStatus, 'paid');
  });

  test('paying twice is refused; agent can now confirm', async () => {
    expectStatus(await p.user.client.post(`/viewings/${paidId}/pay`, { phone: '0712345678' }), 400);
    expectStatus(await p.agent.client.put(`/viewings/${paidId}/status`, { status: 'confirmed' }), 200);
  });

  test('duplicate / unknown / malformed callbacks are ignored and answered 200 (new path and /mpesa alias)', async () => {
    const v = await Viewing.findById(paidId).lean();
    const body = mpesa.mockCallbackBody({ checkoutRequestId: v.fee.mpesa.checkoutRequestId, amount: 500, phone: '254712345678' });
    const dup = await guest().post('/payments/callback', body);
    expectStatus(dup, 200);
    assert.equal(dup.body.ResultCode, 0);
    const after = await Viewing.findById(paidId).lean();
    assert.equal(after.fee.mpesa.receiptNumber, v.fee.mpesa.receiptNumber); // unchanged
    const unknown = await guest().post('/payments/callback', mpesa.mockCallbackBody({ checkoutRequestId: 'ws_CO_nope', amount: 500, phone: '254712345678' }));
    expectStatus(unknown, 200);
    expectStatus(await guest().post('/payments/callback', { hello: 'world' }), 200);
    // the old path is kept as an alias
    const alias = await guest().post('/mpesa/callback', { hello: 'world' });
    expectStatus(alias, 200);
    assert.equal(alias.body.ResultCode, 0);
  });

  test('cancelled STK prompt (mock phone ending 000) -> failed, then retry succeeds', async () => {
    const res = await p.user.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '15:00-16:00' });
    failId = res.body.data._id;
    expectStatus(await p.user.client.post(`/viewings/${failId}/pay`, { phone: '0712345000' }), 200);
    const failed = await waitForPayment(failId);
    assert.equal(failed.fee.paymentStatus, 'failed');
    assert.match(failed.fee.mpesa.resultDesc, /cancelled/i);
    expectStatus(await p.user.client.post(`/viewings/${failId}/pay`, { phone: '0722000111' }), 200);
    assert.equal((await waitForPayment(failId)).fee.paymentStatus, 'paid');
  });

  test('real-shape callback with an amount lower than the fee is recorded as failed', async () => {
    const res = await p.user.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '16:00-17:00' });
    const id = res.body.data._id;
    await Viewing.updateOne({ _id: id }, { 'fee.mpesa.checkoutRequestId': 'ws_CO_REAL_1', 'fee.paymentStatus': 'pending' });
    const body = mpesa.mockCallbackBody({ checkoutRequestId: 'ws_CO_REAL_1', amount: 10, phone: '254712345678' });
    expectStatus(await guest().post('/payments/callback', body), 200);
    const v = await Viewing.findById(id).lean();
    assert.equal(v.fee.paymentStatus, 'failed');
    assert.match(v.fee.mpesa.resultDesc, /less than the fee/);
    await Viewing.deleteOne({ _id: id });
  });

  test('callback token: wrong token is rejected when MPESA_CALLBACK_TOKEN is set', async () => {
    config.mpesa.callbackToken = 'secret-123';
    try {
      expectStatus(await guest().post('/payments/callback?token=wrong', { Body: {} }), 403);
      expectStatus(await guest().post('/payments/callback?token=secret-123', { Body: {} }), 200);
    } finally { config.mpesa.callbackToken = ''; }
  });

  test('unpaid booking releases its slot after the pay window', async () => {
    const res = await other.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '09:00-10:00' });
    const id = res.body.data._id;
    expectStatus(await p.user.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '09:00-10:00' }), 409);
    await Viewing.collection.updateOne({ _id: Viewing.castObject({ _id: id })._id }, { $set: { createdAt: new Date(Date.now() - 31 * 60 * 1000) } });
    const a = await guest().get(`/properties/${p.ids.villa}/availability?date=${date}`);
    assert.equal(a.body.data.slots.find((s) => s.timeSlot === '09:00-10:00').available, true);
    const v = await Viewing.findById(id).lean();
    assert.equal(v.status, 'cancelled');
    const pay = await other.client.post(`/viewings/${id}/pay`, { phone: '0712345678' });
    expectStatus(pay, 400);
    assert.match(pay.body.message, /expired/);
  });

  test('admin stats count the paid fees as revenue', async () => {
    const res = await p.admin.client.get('/admin/stats');
    assert.ok(res.body.data.viewingFeeRevenue.total >= 1000);
  });

  test('teardown: restore fee settings', async () => {
    config.viewing.fee = saved.fee;
    config.mpesa.mock = saved.mock;
    config.mpesa.mockDelayMs = saved.delay;
    await Viewing.deleteMany({ _id: { $in: [paidId, failId] } });
  });
};
