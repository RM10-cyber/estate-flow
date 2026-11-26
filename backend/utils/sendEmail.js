const nodemailer = require('nodemailer');
const config = require('../config');

// Sent messages are kept here when EMAIL_TRANSPORT=memory (used by the test script).
const outbox = [];
let transporter;
let mode;

function getTransporter() {
  if (transporter) return transporter;
  const e = config.email;
  if (e.transport === 'memory' || e.transport === 'log') {
    mode = e.transport;
    transporter = nodemailer.createTransport({ jsonTransport: true });
  } else if (e.smtpHost) {
    mode = 'smtp';
    transporter = nodemailer.createTransport({
      host: e.smtpHost,
      port: e.smtpPort,
      secure: e.smtpPort === 465,
      auth: e.smtpUser ? { user: e.smtpUser, pass: e.smtpPass } : undefined,
    });
  } else if (e.gmailUser && e.gmailPass) {
    mode = 'gmail';
    transporter = nodemailer.createTransport({ service: 'gmail', auth: { user: e.gmailUser, pass: e.gmailPass } });
  } else {
    mode = 'log';
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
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
module.exports.outbox = outbox;
module.exports._setTransporter = _setTransporter;
