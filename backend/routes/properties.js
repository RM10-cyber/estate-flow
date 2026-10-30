const express = require('express');
const router = express.Router();
const Property = require('../models/Property');

// @route   GET /api/properties
// @desc    Get all property listings
router.get('/', async (req, res) => {
  try {
    const properties = await Property.find().populate('agent', 'name email');
    res.json(properties);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// @route   GET /api/properties/:id
// @desc    Get single property by ID
router.get('/:id', async (req, res) => {
  try {
    const property = await Property.findById(req.params.id).populate('agent', 'name email');
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }
    res.json(property);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// @route   POST /api/properties
// @desc    Create a new property listing
router.post('/', async (req, res) => {
  try {
    const { title, description, price, location, type, images, agent } = req.body;

    const newProperty = new Property({
      title,
      description,
      price,
      location,
      type,
      images,
      agent: agent || undefined,
    });

    const property = await newProperty.save();
    res.status(201).json(property);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// @route   PUT /api/properties/:id
// @desc    Update an existing property listing (Owner or Admin only)
router.put('/:id', async (req, res) => {
  try {
    const { title, description, price, location, type, images, requestingUserId, requestingUserRole } = req.body;

    let property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    // OWNERSHIP CHECK: Admin can edit anything; Agents can only edit their own listings
    const isOwner = property.agent && property.agent.toString() === requestingUserId;
    const isAdmin = requestingUserRole === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Unauthorized: You can only edit your own listings.' });
    }

    property = await Property.findByIdAndUpdate(
      req.params.id,
      { $set: { title, description, price, location, type, images } },
      { new: true }
    );

    res.json(property);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// @route   DELETE /api/properties/:id
// @desc    Delete a property listing (Owner or Admin only)
router.delete('/:id', async (req, res) => {
  try {
    const { requestingUserId, requestingUserRole } = req.body;

    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    // OWNERSHIP CHECK: Admin can delete anything; Agents can only delete their own listings
    const isOwner = property.agent && property.agent.toString() === requestingUserId;
    const isAdmin = requestingUserRole === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Unauthorized: You can only delete your own listings.' });
    }

    await property.deleteOne();
    res.json({ message: 'Property removed successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;