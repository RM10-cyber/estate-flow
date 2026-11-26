const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Client, section, test, expectStatus } = require('../helpers');

module.exports = (ctx) => {
  section('Reports: CSV and PDF (admin only)');

  let p;
  const outDir = process.env.REPORT_OUT_DIR || path.join(os.tmpdir(), 'estateflow-test-reports');

  test('setup', () => { p = ctx.prop; fs.mkdirSync(outDir, { recursive: true }); });

  test('guest 401, user 403, agent 403', async () => {
    expectStatus(await new Client(ctx.baseUrl).get('/reports/properties'), 401);
    expectStatus(await p.user.client.get('/reports/properties'), 403);
    expectStatus(await p.agent.client.get('/reports/viewings?format=pdf'), 403);
  });

  test('invalid entity, format or dates return 400', async () => {
    expectStatus(await p.admin.client.get('/reports/users'), 400);
    expectStatus(await p.admin.client.get('/reports/properties?format=xlsx'), 400);
    expectStatus(await p.admin.client.get('/reports/properties?from=yesterday'), 400);
  });

  for (const entity of ['properties', 'inquiries', 'viewings']) {
    test(`${entity} CSV downloads with headers and rows`, async () => {
      const res = await p.admin.client.get(`/reports/${entity}?format=csv`);
      expectStatus(res, 200);
      assert.match(res.headers.get('content-type'), /text\/csv/);
      assert.match(res.headers.get('content-disposition'), new RegExp(`attachment; filename="estateflow-${entity}-\\d{4}-\\d{2}-\\d{2}\\.csv"`));
      const text = typeof res.body === 'string' ? res.body : res.body.toString('utf8');
      const lines = text.replace(/^﻿/, '').trim().split('\n');
      assert.ok(lines.length >= 2, `${entity} CSV should have data rows`);
      fs.writeFileSync(path.join(outDir, `${entity}.csv`), text);
    });

    test(`${entity} PDF downloads as a valid PDF`, async () => {
      const res = await p.admin.client.get(`/reports/${entity}?format=pdf`);
      expectStatus(res, 200);
      assert.equal(res.headers.get('content-type'), 'application/pdf');
      assert.ok(Buffer.isBuffer(res.body));
      assert.equal(res.body.subarray(0, 5).toString(), '%PDF-');
      assert.ok(res.body.length > 1500);
      fs.writeFileSync(path.join(outDir, `${entity}.pdf`), res.body);
    });
  }

  test('report filters (status, type, date range) apply', async () => {
    const res = await p.admin.client.get('/reports/viewings?format=csv&status=completed');
    const text = res.body.toString().replace(/^﻿/, '').trim();
    const rows = text.split('\n').slice(1);
    assert.ok(rows.length >= 1);
    assert.ok(rows.every((r) => r.includes('"completed"')));
    const none = await p.admin.client.get('/reports/inquiries?format=csv&from=2001-01-01&to=2001-01-02');
    assert.equal(none.body.toString().replace(/^﻿/, '').trim().split('\n').length, 1, 'only the header row');
    const emptyPdf = await p.admin.client.get('/reports/inquiries?format=pdf&from=2001-01-01&to=2001-01-02');
    expectStatus(emptyPdf, 200);
  });

  test('CSV cells starting with = are neutralised (formula injection)', async () => {
    await new Client(ctx.baseUrl).post('/inquiries', { name: 'Formula', email: 'f@example.com', message: '=HYPERLINK("http://evil")' });
    const res = await p.admin.client.get('/reports/inquiries?format=csv&type=general');
    const text = res.body.toString();
    assert.ok(text.includes("'=HYPERLINK"), 'formula should be prefixed with a quote');
    console.log(`      (sample reports saved to ${outDir})`);
  });
};
