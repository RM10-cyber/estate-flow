const assert = require('assert/strict');
const { Client, section, test, expectStatus, loginAs } = require('../helpers');
const Viewing = require('../../models/Viewing');

module.exports = (ctx) => {
  section('Admin: stats, user management (admin only)');

  let p;

  test('setup', () => { p = ctx.prop; });

  test('guest 401, user 403, agent 403 on admin routes', async () => {
    expectStatus(await new Client(ctx.baseUrl).get('/admin/stats'), 401);
    expectStatus(await p.user.client.get('/admin/stats'), 403);
    expectStatus(await p.agent.client.get('/admin/users'), 403);
  });

  test('GET /admin/stats returns counts, breakdowns, monthly series, offers and revenue', async () => {
    // mark one viewing as paid so revenue is non-zero
    const v = await Viewing.findOne({ property: p.ids.villa });
    await Viewing.updateOne({ _id: v._id }, { 'fee.amount': 500, 'fee.paymentStatus': 'paid' });

    const res = await p.admin.client.get('/admin/stats');
    expectStatus(res, 200);
    const d = res.body.data;
    for (const k of ['users', 'properties', 'viewings', 'inquiries', 'upcomingViewings']) assert.equal(typeof d.totals[k], 'number', k);
    assert.ok(d.usersByRole.admin >= 1 && d.usersByRole.agent >= 2);
    assert.deepEqual(Object.keys(d.propertiesByStatus), ['for-sale', 'for-rent', 'sold', 'rented']);
    assert.ok(d.propertiesByCity.some((c) => c.city === p.city));
    assert.ok(d.propertiesByType.length >= 1);
    assert.deepEqual(Object.keys(d.viewingsByStatus), ['requested', 'confirmed', 'declined', 'completed', 'cancelled']);
    assert.ok(d.viewingsByStatus.completed >= 1 && d.viewingsByStatus.cancelled >= 1);
    assert.equal(d.viewingsPerMonth.length, 12);
    assert.ok(d.viewingsPerMonth.reduce((a, m) => a + m.count, 0) >= 1);
    assert.ok(d.purchaseInterests.offers.count >= 1);
    assert.ok(d.purchaseInterests.offers.highestAmount >= 42000000);
    assert.ok(d.viewingFeeRevenue.total >= 500);
    assert.ok(Array.isArray(d.recentViewings));
  });

  test('GET /admin/users lists users with search, role filter and pagination; no passwords', async () => {
    const res = await p.admin.client.get('/admin/users?role=agent&limit=100');
    expectStatus(res, 200);
    assert.ok(res.body.data.every((u) => u.role === 'agent'));
    assert.ok(res.body.data.every((u) => u.password === undefined));
    const search = await p.admin.client.get(`/admin/users?q=${encodeURIComponent(p.agent2.user.email)}`);
    assert.equal(search.body.data.length, 1);
    assert.equal(search.body.pagination.total, 1);
    expectStatus(await p.admin.client.get('/admin/users?role=king'), 400);
  });

  test('PUT /admin/users/:id/role promotes a user to agent; invalid role 400; own role blocked', async () => {
    const target = await loginAs(ctx, 'user', 'Future Agent');
    const res = await p.admin.client.put(`/admin/users/${target.user._id}/role`, { role: 'agent' });
    expectStatus(res, 200);
    assert.equal(res.body.data.role, 'agent');
    // the promoted account can now create listings with its existing session
    const created = await target.client.post('/properties', {
      title: 'Promoted agent listing', description: 'Listing by a promoted agent.', price: 5000000, type: 'house', city: p.city, address: '1 Promo St',
    });
    expectStatus(created, 201);
    ctx.promoted = { ...target, propertyId: created.body.data._id };
    expectStatus(await p.admin.client.put(`/admin/users/${target.user._id}/role`, { role: 'superuser' }), 400);
    expectStatus(await p.admin.client.put(`/admin/users/${p.admin.user._id}/role`, { role: 'user' }), 400);
    expectStatus(await p.admin.client.put('/admin/users/64b000000000000000000000/role', { role: 'agent' }), 404);
  });

  test('DELETE /admin/users/:id deletes the user and reassigns their listings to the admin', async () => {
    const { user, client, propertyId } = ctx.promoted;
    expectStatus(await p.admin.client.del(`/admin/users/${p.admin.user._id}`), 400);
    const res = await p.admin.client.del(`/admin/users/${user._id}`);
    expectStatus(res, 200);
    assert.match(res.body.message, /reassigned/);
    const prop = await new Client(ctx.baseUrl).get(`/properties/${propertyId}`);
    assert.equal(prop.body.data.agent._id, p.admin.user._id.toString());
    expectStatus(await client.get('/auth/me'), 401);
    expectStatus(await p.admin.client.del(`/admin/users/${user._id}`), 404);
  });
};
