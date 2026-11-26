const assert = require('assert/strict');
const { Client, section, test, expectStatus, waitForEmail } = require('../helpers');

module.exports = (ctx) => {
  section('Inquiries: public contact form, purchase interest/offers, scoped access');

  const guest = () => new Client(ctx.baseUrl);
  let p; let generalId; let purchaseId; let purchase2Id;

  test('setup', () => { p = ctx.prop; });

  test('guest sends a general contact message (no login)', async () => {
    const res = await guest().post('/inquiries', {
      type: 'general', name: 'Guest Person', email: 'guest@example.com', phone: '+254 722 000 111',
      subject: 'Office hours', message: 'When is your office open on Saturdays?',
    });
    expectStatus(res, 201);
    assert.equal(res.body.data.type, 'general');
    assert.equal(res.body.data.status, 'new');
    assert.equal(res.body.data.user, undefined);
    generalId = res.body.data._id;
    await waitForEmail((m) => /New contact message/.test(m.subject) && m.text.includes('Saturdays'));
  });

  test('guest contact form is validated', async () => {
    const res = await guest().post('/inquiries', { name: '', email: 'bad', message: 'hi', phone: 'abc' });
    expectStatus(res, 400);
    assert.deepEqual(res.body.errors.map((e) => e.field).sort(), ['email', 'message', 'name', 'phone']);
  });

  test('HTML in a message is stored as text and escaped in the email', async () => {
    const res = await guest().post('/inquiries', { name: 'Evil', email: 'evil@example.com', message: '<script>alert(1)</script> hello' });
    expectStatus(res, 201);
    const mail = await waitForEmail((m) => m.text && m.text.includes('alert(1)'));
    assert.equal(mail.html.includes('<script>'), false);
    assert.ok(mail.html.includes('&lt;script&gt;'));
  });

  test('guest cannot send a purchase inquiry (401)', async () => {
    const res = await guest().post('/inquiries', { type: 'purchase', property: p.ids.villa, name: 'G', email: 'g@example.com', message: 'I want to buy' });
    expectStatus(res, 401);
  });

  test('purchase inquiry requires a property and a positive offer', async () => {
    expectStatus(await p.user.client.post('/inquiries', { type: 'purchase', message: 'I want to buy it' }), 400);
    const bad = await p.user.client.post('/inquiries', { type: 'purchase', property: p.ids.villa, message: 'I want to buy it', offerAmount: -10 });
    expectStatus(bad, 400);
    assert.equal(bad.body.errors[0].field, 'offerAmount');
  });

  test('user makes an offer: name/email come from the account, agent copied', async () => {
    const res = await p.user.client.post('/inquiries', { type: 'purchase', property: p.ids.villa, message: 'I would like to make an offer.', offerAmount: 42000000 });
    expectStatus(res, 201);
    const inq = res.body.data;
    assert.equal(inq.email, p.user.user.email);
    assert.equal(inq.name, p.user.user.name);
    assert.equal(inq.agent, p.agent.user._id.toString());
    assert.equal(inq.offerAmount, 42000000);
    purchaseId = inq._id;
  });

  test('offer emails the agent and confirms to the user', async () => {
    const agentMail = await waitForEmail((m) => m.to === p.agent.user.email && /New offer/.test(m.subject));
    assert.match(agentMail.text, /42,000,000/);
    await waitForEmail((m) => m.to === p.user.user.email && /received your interest/.test(m.subject));
  });

  test('second user expresses interest in agent2 listing (no offer amount)', async () => {
    const res = await ctx.user2.client.post('/inquiries', { type: 'purchase', property: p.ids.land, message: 'Is the price negotiable?' });
    expectStatus(res, 201);
    purchase2Id = res.body.data._id;
    await waitForEmail((m) => m.to === p.agent2.user.email && /New buyer interest/.test(m.subject));
  });

  test('agent cannot make an offer on their own listing', async () => {
    expectStatus(await p.agent.client.post('/inquiries', { type: 'purchase', property: p.ids.villa, message: 'Buying my own' }), 400);
  });

  test('guest cannot list inquiries (401)', async () => {
    expectStatus(await guest().get('/inquiries'), 401);
  });

  test('lists are scoped: user own, agent their listings, admin all', async () => {
    const mine = await p.user.client.get('/inquiries');
    assert.deepEqual(mine.body.data.map((i) => i._id), [purchaseId]);
    const ag = await p.agent.client.get('/inquiries');
    assert.ok(ag.body.data.some((i) => i._id === purchaseId));
    assert.equal(ag.body.data.some((i) => i._id === purchase2Id), false);
    const ag2 = await p.agent2.client.get('/inquiries?type=purchase');
    assert.deepEqual(ag2.body.data.map((i) => i._id), [purchase2Id]);
    const all = await p.admin.client.get('/inquiries?limit=100');
    const allIds = all.body.data.map((i) => i._id);
    for (const id of [generalId, purchaseId, purchase2Id]) assert.ok(allIds.includes(id));
    const generalOnly = await p.admin.client.get('/inquiries?type=general&limit=100');
    assert.ok(generalOnly.body.data.every((i) => i.type === 'general'));
  });

  test('GET /inquiries/:id scoped to participants and admin', async () => {
    expectStatus(await p.user.client.get(`/inquiries/${purchaseId}`), 200);
    expectStatus(await p.agent.client.get(`/inquiries/${purchaseId}`), 200);
    expectStatus(await p.agent2.client.get(`/inquiries/${purchaseId}`), 403);
    expectStatus(await ctx.user2.client.get(`/inquiries/${purchaseId}`), 403);
  });

  test('status update: user 403, other agent 403, listing agent and admin OK, invalid 400', async () => {
    expectStatus(await p.user.client.put(`/inquiries/${purchaseId}/status`, { status: 'closed' }), 403);
    expectStatus(await p.agent2.client.put(`/inquiries/${purchaseId}/status`, { status: 'closed' }), 403);
    expectStatus(await p.agent.client.put(`/inquiries/${purchaseId}/status`, { status: 'pending' }), 400);
    const res = await p.agent.client.put(`/inquiries/${purchaseId}/status`, { status: 'contacted' });
    expectStatus(res, 200);
    assert.equal(res.body.data.status, 'contacted');
    const res2 = await p.admin.client.put(`/inquiries/${generalId}/status`, { status: 'closed' });
    assert.equal(res2.body.data.status, 'closed');
  });

  test('delete: other user 403, author OK, admin OK', async () => {
    expectStatus(await p.user.client.del(`/inquiries/${purchase2Id}`), 403);
    expectStatus(await ctx.user2.client.del(`/inquiries/${purchase2Id}`), 200);
    expectStatus(await p.admin.client.del(`/inquiries/${generalId}`), 200);
    expectStatus(await p.admin.client.get(`/inquiries/${generalId}`), 404);
  });
};
