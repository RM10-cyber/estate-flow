const mongoose = require('mongoose');

const TYPES = ['apartment', 'house', 'villa', 'land', 'commercial'];
const STATUSES = ['for-sale', 'for-rent', 'sold', 'rented'];

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 5000 },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    type: { type: String, enum: TYPES, required: [true, 'Type is required'] },
    status: { type: String, enum: STATUSES, default: 'for-sale' },
    city: { type: String, required: [true, 'City is required'], trim: true },
    address: { type: String, required: [true, 'Address is required'], trim: true },
    bedrooms: { type: Number, min: 0, default: 0 },
    bathrooms: { type: Number, min: 0, default: 0 },
    area: { type: Number, min: 0, default: 0 }, // square metres
    images: [{ type: String, trim: true }],
    amenities: [{ type: String, trim: true }],
    featured: { type: Boolean, default: false },
    agent: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

propertySchema.index({ city: 1, type: 1, status: 1, price: 1 });
propertySchema.index({ agent: 1 });
propertySchema.index({ featured: 1, createdAt: -1 });

propertySchema.set('toJSON', { versionKey: false });

propertySchema.statics.TYPES = TYPES;
propertySchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Property', propertySchema);
