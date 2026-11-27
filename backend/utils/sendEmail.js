const nodemailer = require('nodemailer');
const config = require('../config');

// Sent messages are kept here when EMAIL_TRANSPORT=memory (used by the test script).
const outbox = [];
let transporter;
let mode;

// memory / log: nothing leaves the machine. smtp: Gmail (or any SMTP server) with SMTP_USER + SMTP_PASS.
// Without credentials the app falls back to log mode instead of failing.
function getTransporter() {
  if (transporter) return transporter;
  const e = config.email;
  if (e.transport === 'memory' || e.transport === 'log') {
    mode = e.transport;
    transporter = nodemailer.createTransport({ jsonTransport: true });
  } else if (e.smtpUser && e.smtpPass) {
    mode = 'smtp';
    transporter = nodemailer.createTransport({
      host: e.smtpHost,
      port: e.smtpPort,
      secure: e.smtpSecure, // false on 587: the connection is upgraded with STARTTLS ...
      requireTLS: !e.smtpSecure, // ... and refused if the server does not offer it
      auth: { user: e.smtpUser, pass: e.smtpPass },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    });
  } else {
    mode = 'log';
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

/** Checks the SMTP login once at startup and logs the result. Never throws. */
async function verifyEmailTransport() {
  const t = getTransporter();
  if (mode !== 'smtp') {
    if (!config.isTest) console.log(`Email: ${mode} mode (${mode === 'log' ? 'set SMTP_USER and SMTP_PASS in backend/.env to send real emails' : 'nothing is sent'})`);
    return { ok: false, mode };
  }
  try {
    await t.verify();
    console.log(`Email: SMTP login OK (${config.email.smtpUser} via ${config.email.smtpHost}:${config.email.smtpPort})`);
    return { ok: true, mode };
  } catch (err) {
    const reason = `${err.responseCode || err.code || ''} ${err.message.split(/\r?\n/)[0]}`.trim();
    console.error(`Email: SMTP login FAILED (${reason}). Emails will not be delivered until SMTP_USER / SMTP_PASS are fixed.`);
    return { ok: false, mode, error: err.message };
  }
}

/**
 * Sends an email. NEVER throws: failures are logged and { ok: false } is returned,
 * so an email problem can never break the request that triggered it.
 * Accepts { to, subject, html, text } (legacy { email, message } also works).
 */
async function sendEmail(options) {
  const to = options.to || options.email;
  const message = {
    from: config.email.from,
    to,
    subject: options.subject,
    text: options.text || options.message,
    html: options.html,
  };
  try {
    if (!to) throw new Error('No recipient');
    const info = await getTransporter().sendMail(message);
    if (mode === 'memory') outbox.push({ ...message, sentAt: new Date() });
    else if (mode === 'log' && !config.isTest) console.log(`[email:log] to=${to} subject="${message.subject}"`);
    else if (mode === 'smtp' && !config.isTest) console.log(`[email] sent "${message.subject}" to ${to}`);
    return { ok: true, id: info.messageId };
  } catch (err) {
    console.error(`[email] failed to send "${message.subject}" to ${to}: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

// Fire-and-forget helper for controllers: never awaited by the response path.
function sendInBackground(options) {
  sendEmail(options).catch(() => {});
}

// Test hook: force the next send to fail (to prove failures don't crash requests).
function _setTransporter(t) { transporter = t; if (t) mode = 'custom'; else mode = undefined; }

module.exports = sendEmail;
module.exports.sendEmail = sendEmail;
module.exports.sendInBackground = sendInBackground;
module.exports.verifyEmailTransport = verifyEmailTransport;
module.exports.outbox = outbox;
module.exports._setTransporter = _setTransporter;
