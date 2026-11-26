const assert = require('assert/strict');
const { Client, section, test, expectStatus } = require('../helpers');

module.exports = (ctx) => {
  section('Core: health, 404, JSON errors, security headers');

  test('GET /health returns ok', async () => {
    const res = await new Client(ctx.baseUrl).get('/health');
    expectStatus(res, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'ok');
  });

  test('helmet security headers are set', async () => {
    const res = await new Client(ctx.baseUrl).get('/health');
    assert.ok(res.headers.get('x-content-type-options'), 'missing x-content-type-options');
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  test('unknown route returns 404 JSON', async () => {
    const res = await new Client(ctx.baseUrl).get('/does-not-exist');
    expectStatus(res, 404);
    assert.equal(res.body.success, false);
  });

  test('malformed JSON returns 400', async () => {
    const res = await new Client(ctx.baseUrl).post('/auth/login', '{"email": ');
    expectStatus(res, 400);
    assert.equal(res.body.message, 'Malformed JSON body');
  });
};
