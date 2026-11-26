// HTML email templates with the EstateFlow brand header (black, serif headings, neutral body).
const config = require('../config');

const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const clientUrl = () => config.clientUrl[0];
const money = (n) => `KES ${Number(n || 0).toLocaleString('en-KE')}`;
const fmtDate = (d) => {
  const date = typeof d === 'string' ? new Date(`${d}T00:00:00Z`) : d;
  return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};
const viewingDate = (v) => (v.date instanceof Date ? v.date.toISOString().slice(0, 10) : String(v.date));

function layout(title, bodyHtml, cta) {
  const button = cta
    ? `<p style="margin:28px 0 8px"><a href="${esc(cta.url)}" style="background:#f5f5f4;color:#0a0a0a;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;display:inline-block">${esc(cta.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e4e4e7">
<tr><td style="background:#0a0a0a;padding:26px 32px">
  <span style="font-family:Newsreader,Georgia,'Times New Roman',serif;font-size:26px;color:#fafaf9;letter-spacing:.3px">EstateFlow</span>
</td></tr>
<tr><td style="padding:32px">
  <h1 style="font-family:Newsreader,Georgia,'Times New Roman',serif;font-weight:500;font-size:26px;margin:0 0 18px;color:#0a0a0a">${esc(title)}</h1>
  <div style="font-size:15px;line-height:1.65;color:#3f3f46">${bodyHtml}</div>
  ${button}
</td></tr>
<tr><td style="padding:18px 32px;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a">
  EstateFlow &middot; Find, view and buy your next home. This is an automated message.
</td></tr>
</table></td></tr></table></body></html>`;
}

const detailsTable = (rows) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">${rows
  .filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => `<tr><td style="padding:8px 0;color:#71717a;width:38%;border-bottom:1px solid #f4f4f5">${esc(k)}</td><td style="padding:8px 0;color:#18181b;border-bottom:1px solid #f4f4f5">${esc(v)}</td></tr>`)
  .join('')}</table>`;

const viewingRows = (v, p, agent) => [
  ['Property', p?.title],
  ['Address', p ? `${p.address}, ${p.city}` : ''],
  ['Date', fmtDate(viewingDate(v))],
  ['Time', v.timeSlot],
  ['Agent', agent ? `${agent.name} (${agent.email}${agent.phone ? `, ${agent.phone}` : ''})` : ''],
];

// Each template returns { subject, html, text }.
module.exports = {
  esc,

  welcome: (user) => ({
    subject: 'Welcome to EstateFlow',
    text: `Hi ${user.name}, welcome to EstateFlow! You can now book viewings, make offers and save favourites: ${clientUrl()}/properties`,
    html: layout(`Welcome, ${user.name}`,
      `<p>Your EstateFlow account is ready. You can now book property viewings, tell agents you're interested in buying, and save favourites to your dashboard.</p>`,
      { label: 'Browse properties', url: `${clientUrl()}/properties` }),
  }),

  passwordReset: (user, token) => {
    const url = `${clientUrl()}/reset-password/${token}`;
    return {
      subject: 'Reset your EstateFlow password',
      text: `Hi ${user.name}, reset your password here (valid for 10 minutes, single use): ${url}\nIf you didn't request this, ignore this email.`,
      html: layout('Reset your password',
        `<p>Hi ${esc(user.name)}, we received a request to reset your password. The link below is valid for <strong>10 minutes</strong> and can be used once.</p>
         <p style="font-size:13px;color:#71717a">If you didn't request this, you can safely ignore this email.</p>`,
        { label: 'Reset password', url }),
    };
  },

  viewingRequestedUser: (v, p, user, agent) => {
    const unpaid = v.fee?.amount > 0 && v.fee.paymentStatus !== 'paid';
    const lead = unpaid
      ? `Your slot is held. Pay the viewing fee of ${money(v.fee.amount)} with M-Pesa to send the request to the agent.`
      : "Your request has been sent to the agent. You'll get an email as soon as it is confirmed.";
    return {
      subject: `Viewing requested: ${p.title}`,
      text: `Hi ${user.name}, your viewing request for ${p.title} on ${viewingDate(v)} at ${v.timeSlot} was received. ${lead}`,
      html: layout('Viewing request received',
        `<p>Hi ${esc(user.name)}, ${esc(lead.charAt(0).toLowerCase() + lead.slice(1))}</p>${detailsTable(viewingRows(v, p, agent))}`,
        { label: unpaid ? 'Pay the viewing fee' : 'View my viewings', url: `${clientUrl()}/dashboard` }),
    };
  },

  viewingRequestedAgent: (v, p, user, agent) => ({
    subject: `New viewing request: ${p.title}`,
    text: `${user.name} (${user.email}) requested a viewing of ${p.title} on ${viewingDate(v)} at ${v.timeSlot}. Message: ${v.message || '-'}`,
    html: layout('New viewing request',
      `<p>Hi ${esc(agent?.name || 'there')}, a new viewing was requested. Please confirm or decline it from your dashboard.</p>${detailsTable([
        ['Client', `${user.name} (${user.email}${user.phone ? `, ${user.phone}` : ''})`],
        ...viewingRows(v, p).slice(0, 4),
        ['Message', v.message],
      ])}`,
      { label: 'Open agent dashboard', url: `${clientUrl()}/agent` }),
  }),

  viewingStatus: (v, p, user, agent) => {
    const titles = {
      confirmed: 'Your viewing is confirmed',
      declined: 'Your viewing request was declined',
      cancelled: 'Your viewing was cancelled',
      completed: 'Thanks for viewing with us',
    };
    const intros = {
      confirmed: 'Good news: the agent confirmed your viewing. See you there!',
      declined: 'Unfortunately the agent could not accept this viewing time. Please pick another slot.',
      cancelled: 'This viewing has been cancelled. The time slot is free again.',
      completed: 'We hope you enjoyed the viewing. Ready to make an offer? Let the agent know from the property page.',
    };
    return {
      subject: `${titles[v.status] || 'Viewing update'}: ${p.title}`,
      text: `Hi ${user.name}, ${intros[v.status] || `your viewing status is now ${v.status}.`} ${p.title}, ${viewingDate(v)} ${v.timeSlot}.${v.statusNote ? ` Note: ${v.statusNote}` : ''}`,
      html: layout(titles[v.status] || 'Viewing update',
        `<p>Hi ${esc(user.name)}, ${esc(intros[v.status] || `your viewing status is now ${v.status}.`)}</p>${detailsTable([...viewingRows(v, p, agent), ['Note', v.statusNote]])}`,
        { label: v.status === 'declined' ? 'Choose another time' : 'View property', url: `${clientUrl()}/properties/${p._id}` }),
    };
  },

  viewingReminder: (v, p, user, agent) => ({
    subject: `Reminder: viewing tomorrow at ${v.timeSlot.split('-')[0]}`,
    text: `Hi ${user.name}, reminder: your viewing of ${p.title} (${p.address}, ${p.city}) is on ${viewingDate(v)} at ${v.timeSlot}.`,
    html: layout('Your viewing is coming up',
      `<p>Hi ${esc(user.name)}, this is a friendly reminder of your viewing within the next 24 hours.</p>${detailsTable(viewingRows(v, p, agent))}`,
      { label: 'View details', url: `${clientUrl()}/dashboard` }),
  }),

  purchaseUser: (inq, p, agent) => ({
    subject: `We received your interest in ${p.title}`,
    text: `Hi ${inq.name}, thanks for your interest in ${p.title}.${inq.offerAmount ? ` Your offer: ${money(inq.offerAmount)}.` : ''} The agent will contact you soon.`,
    html: layout('Interest received',
      `<p>Hi ${esc(inq.name)}, thanks for your interest. The agent has been notified and will contact you soon.</p>${detailsTable([
        ['Property', p.title], ['Asking price', money(p.price)], ['Your offer', inq.offerAmount ? money(inq.offerAmount) : ''],
        ['Agent', agent ? `${agent.name} (${agent.email})` : ''], ['Your message', inq.message],
      ])}`,
      { label: 'View property', url: `${clientUrl()}/properties/${p._id}` }),
  }),

  purchaseAgent: (inq, p, agent) => ({
    subject: `${inq.offerAmount ? 'New offer' : 'New buyer interest'}: ${p.title}`,
    text: `${inq.name} (${inq.email}, ${inq.phone || 'no phone'}) is interested in ${p.title}.${inq.offerAmount ? ` Offer: ${money(inq.offerAmount)}.` : ''} Message: ${inq.message}`,
    html: layout(inq.offerAmount ? 'New offer received' : 'New buyer interest',
      `<p>Hi ${esc(agent?.name || 'there')}, a client is interested in buying one of your listings.</p>${detailsTable([
        ['Client', `${inq.name} (${inq.email}${inq.phone ? `, ${inq.phone}` : ''})`],
        ['Property', p.title], ['Asking price', money(p.price)], ['Offer', inq.offerAmount ? money(inq.offerAmount) : ''],
        ['Message', inq.message],
      ])}`,
      { label: 'Open agent dashboard', url: `${clientUrl()}/agent` }),
  }),

  generalInquiryAdmin: (inq, p) => ({
    subject: `New contact message${inq.subject ? `: ${inq.subject}` : ''}`,
    text: `From ${inq.name} (${inq.email}, ${inq.phone || 'no phone'})${p ? ` about ${p.title}` : ''}: ${inq.message}`,
    html: layout('New contact message',
      detailsTable([
        ['From', `${inq.name} (${inq.email}${inq.phone ? `, ${inq.phone}` : ''})`],
        ['Subject', inq.subject], ['Property', p?.title], ['Message', inq.message],
      ]),
      { label: 'Open admin dashboard', url: `${clientUrl()}/admin` }),
  }),

  paymentReceived: (v, p, user) => ({
    subject: `Payment received: viewing fee for ${p.title}`,
    text: `Hi ${user.name}, we received your viewing fee of ${money(v.fee.amount)}. M-Pesa receipt: ${v.fee.mpesa?.receiptNumber || '-'}.`,
    html: layout('Payment received',
      `<p>Hi ${esc(user.name)}, thank you, your viewing fee was received.</p>${detailsTable([
        ['Amount', money(v.fee.amount)], ['M-Pesa receipt', v.fee.mpesa?.receiptNumber], ...viewingRows(v, p).slice(0, 4),
      ])}`,
      { label: 'View my viewings', url: `${clientUrl()}/dashboard` }),
  }),
};
