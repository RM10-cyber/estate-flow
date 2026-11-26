const assert = require('assert/strict');
const { Client, section, test, expectStatus, loginAs } = require('../helpers');

module.exports = (ctx) => {
  section('Properties: public browse/search/filter/paginate, CRUD with ownership');

  const city = `Testville${Date.now()}`;
  const guest = () => new Client(ctx.baseUrl);
  let agent; let agent2; let admin; let user;
  const ids = {};

  const base = (over = {}) => ({
    title: 'Garden apartment', description: 'Bright two-bedroom apartment close to shops.',
    price: 8000000, type: 'apartment', status: 'for-sale', city, address: '12 Test Road',
    bedrooms: 2, bathrooms: 1, area: 90, images: ['/images/properties/test.jpg'], amenities: ['Parking', 'Gym'],
    ...over,
  });

  test('setup: log in as agent, second agent, admin and user', async () => {
    agent = await loginAs(ctx, 'agent', 'Agent One');
    agent2 = await loginAs(ctx, 'agent', 'Agent Two');
    admin = await loginAs(ctx, 'admin');
    user = await loginAs(ctx, 'user');
    ctx.prop = { agent, agent2, admin, user, city };
  });

  test('guest cannot create a property (401)', async () => {
    expectStatus(await guest().post('/properties', base()), 401);
  });

  test('user role cannot create a property (403)', async () => {
    expectStatus(await user.client.post('/properties', base()), 403);
  });

  test('create validates fields (400 with field errors)', async () => {
    const res = await agent.client.post('/properties', { title: 'x', price: -5, type: 'castle', bedrooms: 'many' });
    expectStatus(res, 400);
    const fields = res.body.errors.map((e) => e.field);
    for (const f of ['title', 'description', 'price', 'type', 'city', 'address', 'bedrooms']) assert.ok(fields.includes(f), `missing error for ${f}`);
  });

  test('agent creates properties and owns them (agent field cannot be spoofed)', async () => {
    const r1 = await agent.client.post('/properties', base({ agent: agent2.user._id.toString() }));
    expectStatus(r1, 201);
    assert.equal(r1.body.data.agent._id, agent.user._id.toString());
    ids.a = r1.body.data._id;
    const r2 = await agent.client.post('/properties', base({ title: 'Family villa with pool', type: 'villa', price: 45000000, bedrooms: 5, bathrooms: 4, featured: true }));
    const r3 = await agent.client.post('/properties', base({ title: 'Studio for rent', type: 'apartment', status: 'for-rent', price: 35000, bedrooms: 0 }));
    const r4 = await agent2.client.post('/properties', base({ title: 'Commercial plot', type: 'land', price: 12000000, bedrooms: 0, bathrooms: 0 }));
    [r2, r3, r4].forEach((r) => expectStatus(r, 201));
    ids.villa = r2.body.data._id; ids.studio = r3.body.data._id; ids.land = r4.body.data._id;
  });

  test('admin can create a property on behalf of an agent', async () => {
    const res = await admin.client.post('/properties', base({ title: 'Admin listed house', type: 'house', price: 20000000, agent: agent2.user._id.toString() }));
    expectStatus(res, 201);
    assert.equal(res.body.data.agent._id, agent2.user._id.toString());
    ids.house = res.body.data._id;
  });

  test('guest lists properties with pagination metadata', async () => {
    const res = await guest().get(`/properties?city=${city}&limit=2&page=1`);
    expectStatus(res, 200);
    assert.equal(res.body.data.length, 2);
    assert.deepEqual(res.body.pagination, { page: 1, limit: 2, total: 5, pages: 3 });
    assert.ok(res.body.data[0].agent.name, 'agent should be populated');
    assert.equal(res.body.data[0].agent.password, undefined);
    const p3 = await guest().get(`/properties?city=${city}&limit=2&page=3`);
    assert.equal(p3.body.data.length, 1);
  });

  test('city filter is case-insensitive', async () => {
    const res = await guest().get(`/properties?city=${city.toLowerCase()}`);
    assert.equal(res.body.pagination.total, 5);
  });

  test('keyword search (q) matches title/description', async () => {
    const res = await guest().get(`/properties?city=${city}&q=pool`);
    assert.deepEqual(res.body.data.map((p) => p._id), [ids.villa]);
  });

  test('search input with regex characters is safe', async () => {
    expectStatus(await guest().get(`/properties?q=${encodeURIComponent('(.*+[')}`), 200);
  });

  test('filter by type, status, price range, bedrooms', async () => {
    const byType = await guest().get(`/properties?city=${city}&type=villa,land`);
    assert.deepEqual(byType.body.data.map((p) => p._id).sort(), [ids.villa, ids.land].sort());
    const byStatus = await guest().get(`/properties?city=${city}&status=for-rent`);
    assert.deepEqual(byStatus.body.data.map((p) => p._id), [ids.studio]);
    const byPrice = await guest().get(`/properties?city=${city}&minPrice=10000000&maxPrice=25000000`);
    assert.deepEqual(byPrice.body.data.map((p) => p._id).sort(), [ids.land, ids.house].sort());
    const byBeds = await guest().get(`/properties?city=${city}&bedrooms=3`);
    assert.deepEqual(byBeds.body.data.map((p) => p._id), [ids.villa]);
  });

  test('featured filter and price sorting', async () => {
    const feat = await guest().get(`/properties?city=${city}&featured=true`);
    assert.deepEqual(feat.body.data.map((p) => p._id), [ids.villa]);
    const asc = await guest().get(`/properties?city=${city}&sort=price_asc`);
    const prices = asc.body.data.map((p) => p.price);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
    const desc = await guest().get(`/properties?city=${city}&sort=price_desc`);
    assert.equal(desc.body.data[0]._id, ids.villa);
  });

  test('agent=me lists only my listings (needs login)', async () => {
    const mine = await agent2.client.get(`/properties?agent=me&city=${city}`);
    assert.deepEqual(mine.body.data.map((p) => p._id).sort(), [ids.land, ids.house].sort());
    expectStatus(await guest().get('/properties?agent=me'), 401);
  });

  test('invalid filters return 400', async () => {
    expectStatus(await guest().get('/properties?type=castle'), 400);
    expectStatus(await guest().get('/properties?limit=500'), 400);
    expectStatus(await guest().get('/properties?minPrice=abc'), 400);
    expectStatus(await guest().get('/properties?minPrice=10&maxPrice=5'), 400);
  });

  test('NoSQL operator injection in query is stripped', async () => {
    const res = await guest().get(`/properties?city[$ne]=x`);
    assert.ok(res.status === 200 || res.status === 400, `unexpected ${res.status}`);
    if (res.status === 200) assert.notEqual(res.body.pagination.total, 0, 'should not crash');
  });

  test('GET /properties/filters returns cities, types, statuses, price range', async () => {
    const res = await guest().get('/properties/filters');
    expectStatus(res, 200);
    assert.ok(res.body.data.cities.includes(city));
    assert.ok(res.body.data.types.includes('villa'));
    assert.ok(res.body.data.price.max >= 45000000);
  });

  test('guest gets property details; bad and unknown ids handled', async () => {
    const res = await guest().get(`/properties/${ids.villa}`);
    expectStatus(res, 200);
    assert.equal(res.body.data.title, 'Family villa with pool');
    assert.equal(res.body.data.agent.email, agent.user.email);
    expectStatus(await guest().get('/properties/not-an-id'), 400);
    expectStatus(await guest().get('/properties/64b000000000000000000000'), 404);
  });

  test('owner agent updates own listing (partial update, validated)', async () => {
    const res = await agent.client.put(`/properties/${ids.a}`, { price: 7500000, status: 'sold' });
    expectStatus(res, 200);
    assert.equal(res.body.data.price, 7500000);
    assert.equal(res.body.data.status, 'sold');
    assert.equal(res.body.data.title, 'Garden apartment');
    expectStatus(await agent.client.put(`/properties/${ids.a}`, { price: 'free' }), 400);
  });

  test("agent cannot update or delete another agent's listing (403)", async () => {
    expectStatus(await agent.client.put(`/properties/${ids.land}`, { price: 1 }), 403);
    expectStatus(await agent.client.del(`/properties/${ids.land}`), 403);
  });

  test('agent cannot reassign ownership via update', async () => {
    const res = await agent.client.put(`/properties/${ids.a}`, { agent: agent2.user._id.toString() });
    expectStatus(res, 200);
    assert.equal(res.body.data.agent._id, agent.user._id.toString());
  });

  test("admin can update any listing", async () => {
    const res = await admin.client.put(`/properties/${ids.land}`, { featured: true });
    expectStatus(res, 200);
    assert.equal(res.body.data.featured, true);
  });

  test('owner deletes listing; admin deletes any; then 404', async () => {
    expectStatus(await agent.client.del(`/properties/${ids.a}`), 200);
    expectStatus(await guest().get(`/properties/${ids.a}`), 404);
    expectStatus(await admin.client.del(`/properties/${ids.house}`), 200);
    expectStatus(await admin.client.del(`/properties/${ids.house}`), 404);
    ctx.prop.ids = ids; // villa, studio (agent), land (agent2) remain for later suites
  });
};
