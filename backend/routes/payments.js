const router = require('express').Router();
const config = require('../config');
const { handleCallback } = require('../utils/mpesa');

/* POST /api/payments/callback (alias /api/mpesa/callback) - called by Safaricom (public, no login).
   Optional shared secret: MPESA_CALLBACK_TOKEN must match ?token=. Unknown or duplicate
   callbacks are ignored. Safaricom always gets a 200 "Accepted" so it does not retry forever. */
router.post('/callback', async (req, res) => {
  const { callbackToken } = config.mpesa;
  if (callbackToken && req.query.token !== callbackToken) {
    console.warn('[mpesa] callback rejected: bad token');
    return res.status(403).json({ ResultCode: 1, ResultDesc: 'Rejected' });
  }
  try {
    const result = await handleCallback(req.body);
    if (!result.ok) console.warn('[mpesa] callback ignored:', result.reason);
  } catch (err) {
    console.error('[mpesa] callback error:', err.message);
  }
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

module.exports = router;
