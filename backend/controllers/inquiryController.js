const config = require('../config');
const Inquiry = require('../models/Inquiry');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendInBackground } = require('../utils/sendEmail');
const templates = require('../utils/emailTemplates');

const sameId = (a, b) => a && b && a.toString() === (b._id || b).toString();

const populateInquiry = (q) => q
  .populate('property', 'title city address price images status')
  .populate('user', 'name email phone')
  .populate('agent', 'name email phone');

function canSee(inq, user) {
  if (user.role === 'admin') return true;
  return sameId(inq.user?._id || inq.user, user._id) || sameId(inq.agent?._id || inq.agent, user._id);
}

// POST /api/inquiries
//   type=general  -> public (Contact page), guests allowed
//   type=purchase -> logged-in users only: "I'm interested in buying" / "Make an offer"
exports.createInquiry = asyncHandler(async (req, res) => {
  const type = req.body.type || 'general';
  const { property: propertyId, subject, message, offerAmount } = req.body;

  if (type === 'purchase' && !propertyId) throw ApiError.badRequest('Property is required', [{ field: 'property', message: 'Property is required' }]);

  let property = null;
  if (propertyId) {
    property = await Property.findById(propertyId).populate('agent', 'name email phone');
    if (!property) throw ApiError.notFound('Property not found');
    if (type === 'purchase' && ['sold', 'rented'].includes(property.status)) throw ApiError.badRequest('This property is no longer available');
    if (type === 'purchase' && sameId(property.agent?._id, req.user._id)) throw ApiError.badRequest('You cannot make an offer on your own listing');
  }

  const inquiry = await Inquiry.create({
    type,
    property: property?._id,
    agent: property?.agent?._id,
    user: req.user?._id,
    name: req.body.name || req.user?.name,
    email: req.body.email || req.user?.email,
    phone: req.body.phone || req.user?.phone || '',
    subject,
    message,
    offerAmount: type === 'purchase' ? offerAmount : undefined,
  });

  if (type === 'purchase') {
    const agent = property.agent;
    sendInBackground({ to: inquiry.email, ...templates.purchaseUser(inquiry, property, agent) });
    sendInBackground({ to: agent?.email || config.email.adminEmail, ...templates.purchaseAgent(inquiry, property, agent) });
  } else {
    sendInBackground({ to: property?.agent?.email || config.email.adminEmail, ...templates.generalInquiryAdmin(inquiry, property) });
  }

  res.status(201).json({
    success: true,
    data: inquiry,
    message: type === 'purchase' ? 'Your interest was sent to the agent' : 'Thanks! Your message has been sent',
  });
});

// GET /api/inquiries  - admin: all, agent: for their listings, user: their own
exports.listInquiries = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const filter = {};
  if (req.user.role === 'agent') filter.agent = req.user._id;
  else if (req.user.role === 'user') filter.user = req.user._id;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    populateInquiry(Inquiry.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)),
    Inquiry.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});

// GET /api/inquiries/:id
exports.getInquiry = asyncHandler(async (req, res) => {
  const inquiry = await populateInquiry(Inquiry.findById(req.params.id));
  if (!inquiry) throw ApiError.notFound('Inquiry not found');
  if (!canSee(inquiry, req.user)) throw ApiError.forbidden('You cannot view this inquiry');
  res.json({ success: true, data: inquiry });
});

// PUT /api/inquiries/:id/status  (agent of the listing, admin)
exports.updateInquiryStatus = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) throw ApiError.notFound('Inquiry not found');
  if (req.user.role !== 'admin' && !sameId(inquiry.agent, req.user._id)) {
    throw ApiError.forbidden('Only the listing agent or an admin can update this inquiry');
  }
  inquiry.status = req.body.status;
  await inquiry.save();
  res.json({ success: true, data: await populateInquiry(Inquiry.findById(inquiry._id)), message: 'Inquiry updated' });
});

// DELETE /api/inquiries/:id  (admin, or the user who sent it)
exports.deleteInquiry = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) throw ApiError.notFound('Inquiry not found');
  if (req.user.role !== 'admin' && !sameId(inquiry.user, req.user._id)) {
    throw ApiError.forbidden('You can only delete your own inquiries');
  }
  await inquiry.deleteOne();
  res.json({ success: true, message: 'Inquiry deleted' });
});
