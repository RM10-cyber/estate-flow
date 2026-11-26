const config = require('./config');
const connectDB = require('./config/db');
const app = require('./app');

async function start() {
  if (!config.jwt.secret) throw new Error('JWT_SECRET is not set in backend/.env');
  await connectDB();
  if (config.cronEnabled) require('./jobs/reminders').startReminderJob();
  app.listen(config.port, () => {
    console.log(`EstateFlow API running on http://localhost:${config.port} (${config.env})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
