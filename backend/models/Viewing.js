const mongoose = require('mongoose');

const STATUSES = ['requested', 'confirmed', 'declined', 'completed', 'cancelled'];
// Statuses that keep a slot occupied; declined/cancelled free it again.
const ACTIVE_STATUSES = ['requested', 'confirmed', 'completed'];

const viewingSchema = new mongoose.Schema(
  {
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    agent: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // copied from the property
    date: { type: Date, required: true }, // calendar day at UTC midnight
    timeSlot: { type: String, required: true, match: /^\d{2}:\d{2}-\d{2}:\d{2}$/ },
    startsAt: { type: Date, required: true }, // absolute slot start (for reminders / past checks)
    message: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: STATUSES, default: 'requested' },
    active: { type: Boolean, default: true }, // derived from status, used by the unique slot index
    statusNote: { type: String, trim: true, maxlength: 500, default: '' },
    reminderSent: { type: Boolean, default: false },
    fee: {
      amount: { type: Number, default: 0, min: 0 },
      paymentStatus: { type: String, enum: ['none', 'pending', 'paid', 'failed'], default: 'none' },
      paidAt: Date,
      mpesa: {
        phone: String,
        checkoutRequestId: String,
        receiptNumber: String,
        resultDesc: String,
        requestedAt: Date, // when the last STK push was sent
      },
    },
  },
  { timestamps: true }
);

viewingSchema.pre('validate', function syncActive() {
  this.active = ACTIVE_STATUSES.includes(this.status);
});

// A slot can only be taken once per property among non-cancelled/declined viewings.
viewingSchema.index(
  { property: 1, date: 1, timeSlot: 1 },
  { unique: true, partialFilterExpression: { active: true }, name: 'unique_active_slot' }
);
viewingSchema.index({ user: 1, startsAt: -1 });
viewingSchema.index({ agent: 1, startsAt: -1 });
viewingSchema.index({ status: 1, reminderSent: 1, startsAt: 1 });

viewingSchema.set('toJSON', {
  versionKey: false,
  transform: (doc, ret) => {
    if (ret.date instanceof Date) ret.date = ret.date.toISOString().slice(0, 10);
    return ret;
  },
});

viewingSchema.statics.STATUSES = STATUSES;
viewingSchema.statics.ACTIVE_STATUSES = ACTIVE_STATUSES;

module.exports = mongoose.model('Viewing', viewingSchema);
