const mongoose = require('mongoose');

const TYPES = ['general', 'purchase'];
const STATUSES = ['new', 'contacted', 'closed'];

const inquirySchema = new mongoose.Schema(
  {
    // optional for general (Contact page) messages, required for purchase interest
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property' },
    // optional: guests may send general messages
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // copied from the property so agents can list "their" inquiries quickly
    agent: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: TYPES, default: 'general' },
    offerAmount: { type: Number, min: [0, 'Offer cannot be negative'] },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: { type: String, required: [true, 'Email is required'], trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    subject: { type: String, trim: true, maxlength: 150, default: '' },
    message: { type: String, required: [true, 'Message is required'], trim: true, maxlength: 2000 },
    status: { type: String, enum: STATUSES, default: 'new' },
  },
  { timestamps: true }
);

inquirySchema.pre('validate', function requirePropertyForPurchase() {
  if (this.type === 'purchase' && !this.property) {
    this.invalidate('property', 'A property is required for a purchase inquiry');
  }
});

inquirySchema.index({ agent: 1, createdAt: -1 });
inquirySchema.index({ user: 1, createdAt: -1 });

inquirySchema.set('toJSON', { versionKey: false });

inquirySchema.statics.TYPES = TYPES;
inquirySchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Inquiry', inquirySchema);
