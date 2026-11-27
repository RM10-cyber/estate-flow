/*
 * M-Pesa Daraja (Lipa na M-Pesa Online / STK push) for the optional viewing fee.
 *
 * Real mode:  OAuth token -> STK push -> Safaricom calls POST /api/payments/callback (needs a public
 *             URL, e.g. ngrok) -> handleCallback() marks the viewing paid or failed.
 * Mock mode (MPESA_MOCK=true, default): no network. stkPush() returns a fake CheckoutRequestID and,
 *             after MPESA_MOCK_DELAY_MS (3 s), feeds a Safaricom-shaped callback into the SAME
 *             handleCallback(), so the demo exercises the real code path and cannot fail.
 *             A phone number ending in 000 simulates the customer cancelling (ResultCode 1032).
 */
const crypto = require('crypto');
const axios = require('axios');
const config = require('../config');
const Viewing = require('../models/Viewing');
const { sendInBackground } = require('./sendEmail');
const templates = require('./emailTemplates');

const BASE = { sandbox: 'https://sandbox.safaricom.co.ke', production: 'https://api.safaricom.co.ke' };
const baseUrl = () => BASE[config.mpesa.env] || BASE.sandbox;

/* 0712345678 / +254712345678 / 254712345678 / 712345678 / 0112345678 -> 2547XXXXXXXX or 2541XXXXXXXX.
   Returns null when it is not a Kenyan mobile number. */
function normalizePhone(input) {
  const d = String(input || '').replace(/[\s\-()+]/g, '');
  let m;
  if ((m = /^(?:254|0)?([17]\d{8})$/.exec(d))) return `254${m[1]}`;
  return null;
}

/* Daraja timestamp YYYYMMDDHHmmss in Nairobi time (UTC+3). */
function timestamp(now = new Date()) {
  const t = new Date(now.getTime() + 3 * 3600 * 1000);
  return t.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
}

let cachedToken = null; // { value, expiresAt }
async function getAccessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;
  const { consumerKey, consumerSecret } = config.mpesa;
  if (!consumerKey || !consumerSecret) throw new Error('M-Pesa consumer key/secret are not configured');
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
  const { data } = await axios.get(`${baseUrl()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` }, timeout: 15000,
  });
  // token lives 3599 s; refresh a minute early
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (Number(data.expires_in || 3599) - 60) * 1000 };
  return cachedToken.value;
}

function callbackUrl() {
  const { callbackUrl: url, callbackToken } = config.mpesa;
  if (!url) throw new Error('MPESA_CALLBACK_URL is not set (use your public ngrok URL + /api/payments/callback)');
  if (/mpesa/i.test(new URL(url).pathname)) console.warn('[mpesa] MPESA_CALLBACK_URL contains "mpesa": Daraja ignores such URLs. Use /api/payments/callback');
  if (!callbackToken) return url;
  return `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(callbackToken)}`;
}

/* Turns Safaricom's callback body into a flat result. Returns null when the shape is wrong. */
function parseCallback(body) {
  const cb = body?.Body?.stkCallback;
  if (!cb || !cb.CheckoutRequestID) return null;
  const items = Object.fromEntries((cb.CallbackMetadata?.Item || []).map((i) => [i.Name, i.Value]));
  return {
    checkoutRequestId: String(cb.CheckoutRequestID),
    resultCode: Number(cb.ResultCode),
    resultDesc: String(cb.ResultDesc || ''),
    success: Number(cb.ResultCode) === 0,
    receipt: items.MpesaReceiptNumber ? String(items.MpesaReceiptNumber) : undefined,
    amount: items.Amount != null ? Number(items.Amount) : undefined,
    phone: items.PhoneNumber != null ? String(items.PhoneNumber) : undefined,
  };
}

/* Applies a callback to its viewing. Idempotent: only a pending payment is updated, so a
   duplicate or late callback for an already paid/failed request changes nothing. */
async function handleCallback(body) {
  const r = parseCallback(body);
  if (!r) return { ok: false, reason: 'invalid payload' };

  const viewing = await Viewing.findOne({ 'fee.mpesa.checkoutRequestId': r.checkoutRequestId });
  if (!viewing) return { ok: false, reason: 'unknown CheckoutRequestID' };
  if (viewing.fee.paymentStatus !== 'pending') return { ok: true, ignored: true, status: viewing.fee.paymentStatus };

  if (r.success && r.amount != null && r.amount < viewing.fee.amount) {
    r.success = false;
    r.resultDesc = `Amount paid (${r.amount}) is less than the fee (${viewing.fee.amount})`;
  }

  const update = r.success
    ? { 'fee.paymentStatus': 'paid', 'fee.mpesa.receiptNumber': r.receipt || '', 'fee.mpesa.resultDesc': r.resultDesc, 'fee.paidAt': new Date() }
    : { 'fee.paymentStatus': 'failed', 'fee.mpesa.resultDesc': r.resultDesc || 'Payment was not completed' };
  const updated = await Viewing.findOneAndUpdate(
    { _id: viewing._id, 'fee.paymentStatus': 'pending', 'fee.mpesa.checkoutRequestId': r.checkoutRequestId },
    { $set: update },
    { returnDocument: 'after' }
  ).populate('property', 'title city address').populate('user', 'name email phone').populate('agent', 'name email phone');
  if (!updated) return { ok: true, ignored: true };

  if (r.success) notifyPaid(updated);
  return { ok: true, status: updated.fee.paymentStatus };
}

/* After payment: receipt to the client, and only now is the request passed to the agent. */
function notifyPaid(v) {
  if (!v.user || !v.property) return;
  sendInBackground({ to: v.user.email, ...templates.paymentReceived(v, v.property, v.user) });
  const agentMail = templates.viewingRequestedAgent(v, v.property, v.user, v.agent);
  if (v.agent?.email) sendInBackground({ to: v.agent.email, ...agentMail });
  if (config.email.adminEmail && config.email.adminEmail !== v.agent?.email) {
    sendInBackground({ to: config.email.adminEmail, ...agentMail, subject: `[Admin copy] ${agentMail.subject}` });
  }
}

function mockCallbackBody({ checkoutRequestId, amount, phone }) {
  const cancelled = /000$/.test(phone);
  return {
    Body: {
      stkCallback: {
        MerchantRequestID: `mock-${checkoutRequestId.slice(-8)}`,
        CheckoutRequestID: checkoutRequestId,
        ResultCode: cancelled ? 1032 : 0,
        ResultDesc: cancelled ? 'Request cancelled by user' : 'The service request is processed successfully.',
        ...(cancelled ? {} : {
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: amount },
              { Name: 'MpesaReceiptNumber', Value: `MCK${crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 7)}` },
              { Name: 'TransactionDate', Value: Number(timestamp()) },
              { Name: 'PhoneNumber', Value: Number(phone) },
            ],
          },
        }),
      },
    },
  };
}

/* Sends the STK push. Returns { checkoutRequestId, merchantRequestId, customerMessage, mock }. */
async function stkPush({ phone, amount, accountReference, description }) {
  const amt = Math.round(Number(amount));
  if (config.mpesa.mock) {
    const checkoutRequestId = `ws_CO_MOCK_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const timer = setTimeout(() => {
      handleCallback(mockCallbackBody({ checkoutRequestId, amount: amt, phone }))
        .catch((err) => console.error('[mpesa:mock] callback failed:', err.message));
    }, config.mpesa.mockDelayMs);
    timer.unref?.();
    return { checkoutRequestId, merchantRequestId: `mock-${checkoutRequestId.slice(-6)}`, customerMessage: 'Success. Request accepted for processing (mock)', mock: true };
  }

  const token = await getAccessToken();
  const ts = timestamp();
  const { shortcode, passkey } = config.mpesa;
  const { data } = await axios.post(`${baseUrl()}/mpesa/stkpush/v1/processrequest`, {
    BusinessShortCode: shortcode,
    Password: Buffer.from(`${shortcode}${passkey}${ts}`).toString('base64'),
    Timestamp: ts,
    TransactionType: 'CustomerPayBillOnline',
    Amount: amt,
    PartyA: phone,
    PartyB: shortcode,
    PhoneNumber: phone,
    CallBackURL: callbackUrl(),
    AccountReference: String(accountReference).slice(0, 12),
    TransactionDesc: String(description).slice(0, 13),
  }, { headers: { Authorization: `Bearer ${token}` }, timeout: 20000 });

  if (String(data.ResponseCode) !== '0') throw new Error(data.ResponseDescription || data.errorMessage || 'STK push was rejected');
  return { checkoutRequestId: data.CheckoutRequestID, merchantRequestId: data.MerchantRequestID, customerMessage: data.CustomerMessage, mock: false };
}

module.exports = { normalizePhone, timestamp, getAccessToken, stkPush, parseCallback, handleCallback, mockCallbackBody };
