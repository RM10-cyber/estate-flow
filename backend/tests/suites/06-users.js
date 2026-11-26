const assert = require('assert/strict');
const { Client, section, test, expectStatus, loginAs } = require('../helpers');

module.exports = (ctx) => {
  section('Users: favorites and profile');

  let p;

  test('setup', () => { p = ctx.prop; });

  test('guest cannot favorite (401)', async () => {
    expectStatus(await new Client(ctx.baseUrl).post(`/users/favorites/${p.ids.villa}`), 401);
  });

  test('add favorites (idempotent), unknown property 404, bad id 400', async () => {
    const r1 = await p.user.client.post(`/users/favorites/${p.ids.villa}`);
    expectStatus(r1, 200);
    await p.user.client.post(`/users/favorites/${p.ids.villa}`);
    const r2 = await p.user.client.post(`/users/favorites/${p.ids.studio}`);
    assert.deepEqual(r2.body.data.sort(), [p.ids.villa, p.ids.studio].sort());
    expectStatus(await p.user.client.post('/users/favorites/64b000000000000000000000'), 404);
    expectStatus(await p.user.client.post('/users/favorites/nope'), 400);
  });

  test('GET /users/favorites returns populated properties; /auth/me includes favorite ids', async () => {
    const res = await p.user.client.get('/users/favorites');
    expectStatus(res, 200);
    assert.equal(res.body.data.length, 2);
    assert.ok(res.body.data[0].title);
    const me = await p.user.client.get('/auth/me');
    assert.equal(me.body.data.favorites.length, 2);
  });

  test('remove a favorite', async () => {
    const res = await p.user.client.del(`/users/favorites/${p.ids.studio}`);
    expectStatus(res, 200);
    assert.deepEqual(res.body.data, [p.ids.villa]);
  });

  test('update profile (name, phone); role and email cannot be changed here', async () => {
    const res = await p.user.client.put('/users/me', { name: 'Renamed User', phone: '+254 733 123456', role: 'admin', email: 'hijack@example.com' });
    expectStatus(res, 200);
    assert.equal(res.body.data.name, 'Renamed User');
    assert.equal(res.body.data.role, 'user');
    assert.equal(res.body.data.email, p.user.user.email);
    expectStatus(await p.user.client.put('/users/me', { phone: 'not a phone' }), 400);
  });

  test('change password: wrong current 400, weak new 400, success keeps session', async () => {
    const u = await loginAs(ctx, 'user', 'Pw Changer');
    expectStatus(await u.client.put('/users/me/password', { currentPassword: 'Wrong123!', newPassword: 'Brandnew123!' }), 400);
    expectStatus(await u.client.put('/users/me/password', { currentPassword: 'Password123!', newPassword: 'weak' }), 400);
    const ok = await u.client.put('/users/me/password', { currentPassword: 'Password123!', newPassword: 'Brandnew123!' });
    expectStatus(ok, 200);
    expectStatus(await u.client.get('/auth/me'), 200);
    expectStatus(await new Client(ctx.baseUrl).post('/auth/login', { email: u.user.email, password: 'Brandnew123!' }), 200);
  });

  test('deleting a property removes it from favorites', async () => {
    const created = await p.agent.client.post('/properties', {
      title: 'Temp listing', description: 'Will be deleted soon.', price: 1000, type: 'house', city: p.city, address: 'Temp',
    });
    const id = created.body.data._id;
    await p.user.client.post(`/users/favorites/${id}`);
    await p.agent.client.del(`/properties/${id}`);
    const favs = await p.user.client.get('/users/favorites');
    assert.equal(favs.body.data.some((f) => f._id === id), false);
  });
};
