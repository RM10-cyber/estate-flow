const express = require('express');
const router = express.Router();
const Inquiry = require('../models/Inquiry');

// @route   GET /api/inquiries
// @desc    Get all inquiries for Staff & Admin
router.get('/', async (req, res) => {
  try {
    const inquiries = await Inquiry.find()
      .populate('property', 'title location price')
      .populate('user', 'name email')
      .sort({ createdAt: -1 });
    res.json(inquiries);
  } catch (err) {
    res.status(500).json({ message: 'Server error fetching inquiries', error: err.message });
  }
});

// @route   POST /api/inquiries
// @desc    Submit a new property inquiry from Customer
router.post('/', async (req, res) => {
  try {
    const { property, user, message } = req.body;

    if (!property || !message) {
      return res.status(400).json({ message: 'Property ID and message are required.' });
    }

    const newInquiry = new Inquiry({
      property,
      user: user || undefined,
      message,
    });

    const savedInquiry = await newInquiry.save();
    res.status(201).json(savedInquiry);
  } catch (err) {
    console.error('Inquiry Submission Error:', err);
    res.status(500).json({ message: 'Error submitting inquiry', error: err.message });
  }
});

// @route   PUT /api/inquiries/:id/status
// @desc    Update inquiry status
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const inquiry = await Inquiry.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    res.json(inquiry);
  } catch (err) {
    res.status(500).json({ message: 'Server error updating status', error: err.message });
  }
});

module.exports = router;