/*
 * EstateFlow API test script.
 *   npm test                  (from backend/)
 * Runs the real Express app in-process against a SEPARATE database
 * (default "estate-flow-test", override with TEST_DB_NAME) so your real data is never touched.
 * Emails are captured in memory (EMAIL_TRANSPORT=memory) and asserted on, nothing is sent.
 */
process.env.NODE_ENV = 'test';
process.env.EMAIL_TRANSPORT = 'memory';
process.env.MONGO_DB_NAME = process.env.TEST_DB_NAME || 'estate-flow-test';
process.env.RATE_LIMIT_AUTH_MAX = process.env.RATE_LIMIT_AUTH_MAX || '1000';
process.env.ENABLE_CRON = 'false';
process.env.VIEWING_FEE = process.env.VIEWING_FEE || '0';

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const config = require('../config');
const { tests } = require('./helpers');

function dbNameInUri(uri) {
  const m = (uri || '').match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return m && m[1] ? decodeURIComponent(m[1]) : 'test';
}

async function main() {
  if (process.env.MONGO_DB_NAME === dbNameInUri(config.mongoUri)) {
    console.error(`Refusing to run: test DB "${process.env.MONGO_DB_NAME}" is the same as the app DB in MONGO_URI.`);
    process.exit(1);
  }

  const connectDB = require('../config/db');
  await connectDB({ silent: true });
  console.log(`Test database: ${mongoose.connection.name}`);

  // Reset the test DB with the seed data when the seed script exists.
  const seedPath = path.join(__dirname, '..', 'seed', 'seed.js');
  const ctx = { seeded: false };
  if (fs.existsSync(seedPath)) {
    const { seed } = require(seedPath);
    await seed({ quiet: true });
    ctx.seeded = true;
  } else {
    await mongoose.connection.db.dropDatabase();
  }

  const app = require('../app');
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  ctx.baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const suiteDir = path.join(__dirname, 'suites');
  for (const f of fs.readdirSync(suiteDir).filter((x) => x.endsWith('.js')).sort()) {
    require(path.join(suiteDir, f))(ctx);
  }

  let passed = 0;
  const failures = [];
  const started = Date.now();
  for (const t of tests) {
    if (t.section) { console.log(`\n${t.section}`); continue; }
    try {
      await t.fn();
      passed += 1;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      failures.push({ name: t.name, err });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    }
  }

  console.log(`\n${passed} passed, ${failures.length} failed (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  server.close();
  await mongoose.disconnect();
  process.exit(failures.length ? 1 : 0);
}

main().catch(async (err) => {
  console.error('Test runner crashed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
