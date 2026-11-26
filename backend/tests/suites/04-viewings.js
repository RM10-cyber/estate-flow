const assert = require('assert/strict');
const { Client, section, test, expectStatus, futureDate, waitForEmail, loginAs } = require('../helpers');
const Viewing = require('../../models/Viewing');

module.exports = (ctx) => {
  section('Viewings: availability, booking, double-booking, status workflow, cancel');

  const guest = () => new Client(ctx.baseUrl);
  const date = futureDate(3);
  let p; let user2; let viewingId; let viewing2Id;

  // a Sunday at least 3 days ahead
  const sunday = (() => {
    const d = new Date(`${futureDate(3)}T00:00:00Z`);
    while (d.getUTCDay() !== 0) d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  })();

  test('setup: second user', async () => {
    p = ctx.prop;
    user2 = await loginAs(ctx, 'user', 'Second User');
  });

  test('guest sees availability for a date (all 8 slots free)', async () => {
    const res = await guest().get(`/properties/${p.ids.villa}/availability?date=${date}`);
    expectStatus(res, 200);
    assert.equal(res.body.data.slots.length, 8);
    assert.equal(res.body.data.availableCount, 8);
    assert.equal(res.body.data.slots[0].timeSlot, '09:00-10:00');
  });

  test('availability: closed on Sundays, past dates unavailable, bad date 400', async () => {
    const sun = await guest().get(`/properties/${p.ids.villa}/availability?date=${sunday}`);
    assert.equal(sun.body.data.closed, true);
    assert.equal(sun.body.data.availableCount, 0);
    const past = await guest().get(`/properties/${p.ids.villa}/availability?date=2020-01-07`);
    assert.equal(past.body.data.availableCount, 0);
    assert.equal(past.body.data.slots[0].reason, 'past');
    expectStatus(await guest().get(`/properties/${p.ids.villa}/availability`), 400);
    expectStatus(await guest().get(`/properties/${p.ids.villa}/availability?date=2026-13-45`), 400);
    expectStatus(await guest().get(`/properties/64b000000000000000000000/availability?date=${date}`), 404);
  });

  test('guest cannot book a viewing (401)', async () => {
    const res = await guest().post('/viewings', { property: p.ids.villa, date, timeSlot: '10:00-11:00' });
    expectStatus(res, 401);
  });

  test('booking validates input', async () => {
    const res = await p.user.client.post('/viewings', { property: 'x', date: '12/12/2030', timeSlot: 'morning' });
    expectStatus(res, 400);
    assert.deepEqual(res.body.errors.map((e) => e.field).sort(), ['date', 'property', 'timeSlot']);
  });

  test('user books a viewing (requested, agent copied, no fee)', async () => {
    const res = await p.user.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '10:00-11:00', message: 'Can I bring my partner?' });
    expectStatus(res, 201);
    const v = res.body.data;
    assert.equal(v.status, 'requested');
    assert.equal(v.date, date);
    assert.equal(v.agent._id, p.agent.user._id.toString());
    assert.equal(v.property.title, 'Family villa with pool');
    assert.equal(v.fee.paymentStatus, 'none');
    viewingId = v._id;
  });

  test('booking emails the user and the agent', async () => {
    await waitForEmail((m) => m.to === p.user.user.email && /Viewing requested/.test(m.subject));
    const agentMail = await waitForEmail((m) => m.to === p.agent.user.email && /New viewing request/.test(m.subject));
    assert.match(agentMail.text, /Can I bring my partner/);
  });

  test('the same slot cannot be booked twice (409), availability shows it booked', async () => {
    const res = await user2.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '10:00-11:00' });
    expectStatus(res, 409);
    const av = await guest().get(`/properties/${p.ids.villa}/availability?date=${date}`);
    const slot = av.body.data.slots.find((s) => s.timeSlot === '10:00-11:00');
    assert.equal(slot.available, false);
    assert.equal(slot.reason, 'booked');
    assert.equal(av.body.data.availableCount, 7);
  });

  test('parallel requests for one slot: exactly one wins', async () => {
    const body = { property: p.ids.studio, date, timeSlot: '14:00-15:00' };
    const [a, b] = await Promise.all([p.user.client.post('/viewings', body), user2.client.post('/viewings', body)]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    viewing2Id = (a.status === 201 ? a : b).body.data._id;
  });

  test('cannot book in the past, on Sundays, or outside working hours', async () => {
    const past = await p.user.client.post('/viewings', { property: p.ids.villa, date: '2020-01-07', timeSlot: '10:00-11:00' });
    expectStatus(past, 400);
    assert.match(past.body.message, /past/);
    expectStatus(await p.user.client.post('/viewings', { property: p.ids.villa, date: sunday, timeSlot: '10:00-11:00' }), 400);
    expectStatus(await p.user.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '20:00-21:00' }), 400);
  });

  test('agent cannot book their own listing', async () => {
    expectStatus(await p.agent.client.post('/viewings', { property: p.ids.villa, date, timeSlot: '11:00-12:00' }), 400);
  });

  test('lists are scoped: user sees own, agent sees assigned, admin sees all', async () => {
    const mine = await p.user.client.get('/viewings');
    expectStatus(mine, 200);
    assert.ok(mine.body.data.every((v) => v.user._id === p.user.user._id.toString()));
    assert.ok(mine.body.data.some((v) => v._id === viewingId));
    const agentList = await p.agent.client.get('/viewings');
    assert.ok(agentList.body.data.every((v) => v.agent._id === p.agent.user._id.toString()));
    const agent2List = await p.agent2.client.get('/viewings');
    assert.equal(agent2List.body.data.some((v) => v._id === viewingId), false);
    const all = await p.admin.client.get('/viewings?limit=100');
    assert.ok(all.body.data.some((v) => v._id === viewingId));
    const filtered = await p.user.client.get('/viewings?status=requested&upcoming=true');
    assert.ok(filtered.body.data.every((v) => v.status === 'requested'));
  });

  test('GET /viewings/:id only for participants and admin', async () => {
    expectStatus(await p.user.client.get(`/viewings/${viewingId}`), 200);
    expectStatus(await p.agent.client.get(`/viewings/${viewingId}`), 200);
    expectStatus(await p.admin.client.get(`/viewings/${viewingId}`), 200);
    expectStatus(await user2.client.get(`/viewings/${viewingId}`), 403);
    expectStatus(await p.agent2.client.get(`/viewings/${viewingId}`), 403);
  });

  test('user cannot change status (403); other agent cannot (403)', async () => {
    expectStatus(await p.user.client.put(`/viewings/${viewingId}/status`, { status: 'confirmed' }), 403);
    expectStatus(await p.agent2.client.put(`/viewings/${viewingId}/status`, { status: 'confirmed' }), 403);
    expectStatus(await p.agent.client.put(`/viewings/${viewingId}/status`, { status: 'teleported' }), 400);
  });

  test('cannot complete a viewing that is only requested / in the future', async () => {
    expectStatus(await p.agent.client.put(`/viewings/${viewingId}/status`, { status: 'completed' }), 400);
  });

  test('assigned agent confirms; user gets the confirmation email', async () => {
    const res = await p.agent.client.put(`/viewings/${viewingId}/status`, { status: 'confirmed', note: 'Meet at the gate' });
    expectStatus(res, 200);
    assert.equal(res.body.data.status, 'confirmed');
    const mail = await waitForEmail((m) => m.to === p.user.user.email && /confirmed/i.test(m.subject));
    assert.match(mail.text, /Meet at the gate/);
  });

  test('cannot confirm twice (invalid transition)', async () => {
    expectStatus(await p.agent.client.put(`/viewings/${viewingId}/status`, { status: 'confirmed' }), 400);
  });

  test('completing works once the viewing time has passed', async () => {
    await Viewing.updateOne({ _id: viewingId }, { startsAt: new Date(Date.now() - 3600 * 1000) });
    const res = await p.agent.client.put(`/viewings/${viewingId}/status`, { status: 'completed' });
    expectStatus(res, 200);
    assert.equal(res.body.data.status, 'completed');
    expectStatus(await p.user.client.put(`/viewings/${viewingId}/cancel`), 400);
  });

  test('admin can decline a requested viewing; declined frees the slot', async () => {
    const res = await p.admin.client.put(`/viewings/${viewing2Id}/status`, { status: 'declined', note: 'Agent unavailable' });
    expectStatus(res, 200);
    await waitForEmail((m) => /declined/i.test(m.subject));
    const rebook = await user2.client.post('/viewings', { property: p.ids.studio, date, timeSlot: '14:00-15:00' });
    expectStatus(rebook, 201);
    ctx.viewingToCancel = rebook.body.data._id;
  });

  test('only the booking user can cancel; cancelled frees the slot and emails both sides', async () => {
    const id = ctx.viewingToCancel;
    expectStatus(await p.user.client.put(`/viewings/${id}/cancel`), 403);
    const res = await user2.client.put(`/viewings/${id}/cancel`, { reason: 'Change of plans' });
    expectStatus(res, 200);
    assert.equal(res.body.data.status, 'cancelled');
    await waitForEmail((m) => m.to === user2.user.email && /cancelled/i.test(m.subject));
    await waitForEmail((m) => m.to === p.agent.user.email && /cancelled by client/i.test(m.subject));
    expectStatus(await user2.client.put(`/viewings/${id}/cancel`), 400);
    const av = await guest().get(`/properties/${p.ids.studio}/availability?date=${date}`);
    assert.equal(av.body.data.slots.find((s) => s.timeSlot === '14:00-15:00').available, true);
  });

  test('sold properties cannot be booked', async () => {
    await p.agent2.client.put(`/properties/${p.ids.land}`, { status: 'sold' });
    expectStatus(await p.user.client.post('/viewings', { property: p.ids.land, date, timeSlot: '09:00-10:00' }), 400);
    await p.agent2.client.put(`/properties/${p.ids.land}`, { status: 'for-sale' });
    ctx.user2 = user2;
  });
};
