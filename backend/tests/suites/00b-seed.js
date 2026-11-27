const assert = require('assert/strict');
const { Client, section, test, expectStatus } = require('../helpers');
const { USERS, PASSWORD } = require('../../seed/seed');

module.exports = (ctx) => {
  section('Seed data: demo logins and content');

  test('seed ran before the tests', () => assert.equal(ctx.seeded, true));

  test('15 properties across several cities, guests can browse them', async () => {
    const res = await new Client(ctx.baseUrl).get('/properties?limit=50');
    expectStatus(res, 200);
    assert.equal(res.body.pagination.total, 15);
    const cities = new Set(res.body.data.map((p) => p.city));
    assert.ok(cities.size >= 5, `expected 5+ cities, got ${[...cities]}`);
    assert.ok(res.body.data.every((p) => p.images.length && p.images[0].startsWith('/images/')));
  });

  for (const u of USERS) {
    test(`demo login works: ${u.email} (${u.role})`, async () => {
      const c = new Client(ctx.baseUrl);
      const res = await c.post('/auth/login', { email: u.email, password: PASSWORD });
      expectStatus(res, 200);
      assert.equal(res.body.data.role, u.role);
    });
  }

  test('demo user has viewings and inquiries in several statuses', async () => {
    const c = new Client(ctx.baseUrl);
    await c.post('/auth/login', { email: USERS.find((u) => u.role === 'admin').email, password: PASSWORD });
    const stats = (await c.get('/admin/stats')).body.data;
    const vs = stats.viewingsByStatus;
    for (const s of ['requested', 'confirmed', 'declined', 'completed', 'cancelled']) assert.ok(vs[s] >= 1, `no ${s} viewing`);
    assert.ok(stats.inquiriesByType.general >= 2 && stats.inquiriesByType.purchase >= 3);
    assert.ok(stats.viewingFeeRevenue.total >= 500);
  });
};
