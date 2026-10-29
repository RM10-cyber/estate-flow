const router = require('express').Router();
const Inquiry = require('../models/Inquiry');
const Property = require('../models/Property');
const sendEmail = require('../utils/sendEmail');

// CREATE AN INQUIRY ROUTE
router.post('/', async (req, res) => {
  try {
    const { property, name, email, message } = req.body;

    // 1. Save inquiry to MongoDB (Collection #3)
    const newInquiry = new Inquiry({
      property,
      name,
      email,
      message
    });

    const savedInquiry = await newInquiry.save();

    // 2. Fetch property details to include the title in the email
    const propertyDetails = await Property.findById(property);

    // 3. Send email notification to staff/admin
    try {
      await sendEmail({
        email: process.env.EMAIL_USER,
        subject: `New Property Inquiry: ${propertyDetails ? propertyDetails.title : 'Listing'}`,
        message: `You have a new inquiry from a customer!\n\nCustomer Name: ${name}\nCustomer Email: ${email}\nProperty: ${propertyDetails ? propertyDetails.title : 'N/A'}\nMessage: "${message}"`
      });
    } catch (emailErr) {
      console.log('Inquiry email failed (non-blocking):', emailErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Inquiry submitted successfully',
      inquiry: savedInquiry
    });

  } catch (err) {
    res.status(500).json({ message: 'Error submitting inquiry', error: err.message });
  }
});

// GET ALL INQUIRIES
router.get('/', async (req, res) => {
  try {
    const inquiries = await Inquiry.find().populate('property', 'title location price');
    res.status(200).json(inquiries);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching inquiries', error: err.message });
  }
});

module.exports = router;