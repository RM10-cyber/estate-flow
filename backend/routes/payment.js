const router = require('express').Router();
const axios = require('axios');
const Payment = require('../models/Payment');

// Helper to generate Safaricom timestamp (YYYYMMDDHHmmss)
const getTimestamp = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
};

// Route to trigger STK Push
router.post('/stkpush', async (req, res) => {
  const { phone, amount, propertyId, userId } = req.body; // phone format: 2547XXXXXXXX
  
  try {
    // 1. Get OAuth Access Token from Safaricom
    const auth = Buffer.from(`${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`).toString('base64');
    const tokenResponse = await axios.get('https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', {
      headers: { Authorization: `Basic ${auth}` }
    });
    const accessToken = tokenResponse.data.access_token;

    // 2. Prepare STK Push parameters
    const timestamp = getTimestamp();
    const password = Buffer.from(`${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${timestamp}`).toString('base64');

    // 3. Fire STK Push Request
    const stkResponse = await axios.post('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
      BusinessShortCode: process.env.MPESA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amount,
      PartyA: phone,
      PartyB: process.env.MPESA_SHORTCODE,
      PhoneNumber: phone,
      CallBackURL: 'https://mydomain.com/api/payment/callback', // In local dev, use an ngrok URL
      AccountReference: 'EstateFlow',
      TransactionDesc: 'Property Booking Fee'
    }, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    // 4. Save payment record to MongoDB as Pending
    const newPayment = new Payment({
      user: userId || undefined,
      property: propertyId || undefined,
      amount: Number(amount),
      phone,
      checkoutRequestId: stkResponse.data.CheckoutRequestID,
      status: 'Pending'
    });
    await newPayment.save();

    res.status(200).json({
      success: true,
      message: 'STK push sent successfully. Check your phone to enter PIN.',
      data: stkResponse.data
    });
  } catch (err) {
    res.status(500).json({ 
      success: false, 
      message: 'M-Pesa payment failed', 
      error: err.response?.data || err.message 
    });
  }
});

// Route to receive callback results from Safaricom after user inputs PIN
router.post('/callback', async (req, res) => {
  try {
    const callbackData = req.body.Body.stkCallback;
    const checkoutRequestId = callbackData.CheckoutRequestID;
    
    if (callbackData.ResultCode === 0) {
      // Transaction successful! Extract receipt number and update database record
      const meta = callbackData.CallbackMetadata.Item;
      const receiptObj = meta.find(item => item.Name === 'MpesaReceiptNumber');
      const receiptNumber = receiptObj ? receiptObj.Value : '';

      await Payment.findOneAndUpdate(
        { checkoutRequestId },
        { status: 'Completed', mpesaReceiptNumber: receiptNumber }
      );

      console.log('Payment successful & saved to DB:', receiptNumber);
    } else {
      // Transaction failed or canceled by user
      await Payment.findOneAndUpdate(
        { checkoutRequestId },
        { status: 'Failed' }
      );

      console.log('Payment failed:', callbackData.ResultDesc);
    }
  } catch (err) {
    console.error('Error handling payment callback:', err);
  }

  res.status(200).json({ received: true });
});

module.exports = router;