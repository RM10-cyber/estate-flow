const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const int = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const bool = (v, d) => (v === undefined || v === '' ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));

const env = process.env.NODE_ENV || 'development';

module.exports = {
  env,
  isProd: env === 'production',
  isTest: env === 'test',
  port: int(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI,
  mongoDbName: process.env.MONGO_DB_NAME || undefined, // overrides the db named in MONGO_URI (tests use this)
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()),
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    cookieName: 'token',
    cookieMaxAgeMs: int(process.env.JWT_COOKIE_MAX_AGE_MS, 24 * 60 * 60 * 1000),
    sameSite: process.env.COOKIE_SAMESITE || (env === 'production' ? 'none' : 'lax'),
  },
  bcryptRounds: int(process.env.BCRYPT_ROUNDS, 12),
  rateLimit: {
    authWindowMs: int(process.env.RATE_LIMIT_AUTH_WINDOW_MS, 15 * 60 * 1000),
    authMax: int(process.env.RATE_LIMIT_AUTH_MAX, 20),
  },
  // Email: Gmail SMTP (smtp.gmail.com:587, STARTTLS) with a Google App Password.
  // EMAIL_TRANSPORT=memory (tests: kept in an array) or log (printed, never sent) overrides SMTP.
  email: {
    transport: process.env.EMAIL_TRANSPORT || '',
    smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
    smtpPort: int(process.env.SMTP_PORT, 587),
    smtpSecure: bool(process.env.SMTP_SECURE, false), // true only for port 465; 587 upgrades with STARTTLS
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''), // Google shows app passwords in groups of 4
    from: process.env.EMAIL_FROM || `"EstateFlow" <${process.env.SMTP_USER || 'no-reply@estateflow.com'}>`,
    adminEmail: process.env.ADMIN_EMAIL || process.env.SMTP_USER || '',
  },
  viewing: {
    fee: int(process.env.VIEWING_FEE, 0),
    startHour: int(process.env.VIEWING_START_HOUR, 9),
    endHour: int(process.env.VIEWING_END_HOUR, 17),
    slotMinutes: int(process.env.VIEWING_SLOT_MINUTES, 60),
    tzOffset: process.env.VIEWING_TZ_OFFSET || '+03:00', // Africa/Nairobi
    maxDaysAhead: int(process.env.VIEWING_MAX_DAYS_AHEAD, 90),
    // comma separated weekday numbers with no viewings (0 = Sunday)
    closedWeekdays: (process.env.VIEWING_CLOSED_WEEKDAYS ?? '0').split(',').filter((s) => s !== '').map(Number),
  },
  // M-Pesa Daraja (STK push) for the optional viewing fee. Mock mode is the default so the
  // demo works offline: the pay endpoint simulates the Safaricom callback after mockDelayMs.
  mpesa: {
    mock: bool(process.env.MPESA_MOCK, true),
    mockDelayMs: int(process.env.MPESA_MOCK_DELAY_MS, 3000),
    env: process.env.MPESA_ENV || 'sandbox',
    consumerKey: process.env.MPESA_CONSUMER_KEY || '',
    consumerSecret: process.env.MPESA_CONSUMER_SECRET || '',
    shortcode: process.env.MPESA_SHORTCODE || '174379',
    passkey: process.env.MPESA_PASSKEY || '',
    callbackUrl: process.env.MPESA_CALLBACK_URL || '',
    // optional shared secret appended to the callback URL (?token=...) and checked on arrival
    callbackToken: process.env.MPESA_CALLBACK_TOKEN || '',
    // unpaid viewings release their slot after this many minutes
    payWindowMinutes: int(process.env.MPESA_PAY_WINDOW_MINUTES, 30),
  },
  cronEnabled: bool(process.env.ENABLE_CRON, env !== 'test'),
};
