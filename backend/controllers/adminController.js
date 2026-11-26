const config = require('../config');
const User = require('../models/User');
const Property = require('../models/Property');
const Viewing = require('../models/Viewing');
const Inquiry = require('../models/Inquiry');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
const groupCount = (Model, field, match = {}) => Model.aggregate([
  { $match: match },
  { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  { $sort: { count: -1, _id: 1 } },
]);

// Last 12 calendar months as YYYY-MM keys (agency timezone), oldest first.
function last12Months() {
  const now = new Date(Date.now() + 3 * 3600 * 1000);
  const months = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  return months;
}

// GET /api/admin/stats
exports.getStats = asyncHandler(async (req, res) => {
  const months = last12Months();
  const tz = config.viewing.tzOffset;

  const [
    usersByRole, propsByStatus, propsByType, propsByCity, viewingsByStatus, viewingsMonthly,
    inqByType, inqByStatus, offerAgg, revenueAgg, totals, recentViewings, recentInquiries,
  ] = await Promise.all([
    groupCount(User, 'role'),
    groupCount(Property, 'status'),
    groupCount(Property, 'type'),
    groupCount(Property, 'city'),
    groupCount(Viewing, 'status'),
    Viewing.aggregate([
      { $project: { month: { $dateToString: { format: '%Y-%m', date: '$startsAt', timezone: tz } }, status: 1 } },
      { $match: { month: { $gte: months[0], $lte: months[11] } } },
      { $group: { _id: '$month', count: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } } } },
    ]),
    groupCount(Inquiry, 'type'),
    groupCount(Inquiry, 'status', { type: 'purchase' }),
    Inquiry.aggregate([
      { $match: { type: 'purchase', offerAmount: { $gt: 0 } } },
      { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$offerAmount' }, avg: { $avg: '$offerAmount' }, max: { $max: '$offerAmount' } } },
    ]),
    Viewing.aggregate([
      { $match: { 'fee.paymentStatus': 'paid' } },
      { $group: { _id: null, total: { $sum: '$fee.amount' }, count: { $sum: 1 } } },
    ]),
    Promise.all([User.countDocuments(), Property.countDocuments(), Viewing.countDocuments(), Inquiry.countDocuments(),
      Viewing.countDocuments({ status: { $in: ['requested', 'confirmed'] }, startsAt: { $gte: new Date() } })]),
    Viewing.find().sort({ createdAt: -1 }).limit(5).populate('property', 'title city').populate('user', 'name email'),
    Inquiry.find().sort({ createdAt: -1 }).limit(5).populate('property', 'title city'),
  ]);

  const monthly = toMap(viewingsMonthly);
  const completedMonthly = Object.fromEntries(viewingsMonthly.map((r) => [r._id, r.completed]));
  const purchaseByStatus = toMap(inqByStatus);

  res.json({
    success: true,
    data: {
      totals: {
        users: totals[0], properties: totals[1], viewings: totals[2], inquiries: totals[3], upcomingViewings: totals[4],
      },
      usersByRole: { user: 0, agent: 0, admin: 0, ...toMap(usersByRole) },
      propertiesByStatus: Object.fromEntries(Property.STATUSES.map((s) => [s, toMap(propsByStatus)[s] || 0])),
      propertiesByType: propsByType.map((r) => ({ type: r._id, count: r.count })),
      propertiesByCity: propsByCity.map((r) => ({ city: r._id, count: r.count })),
      viewingsByStatus: Object.fromEntries(Viewing.STATUSES.map((s) => [s, toMap(viewingsByStatus)[s] || 0])),
      viewingsPerMonth: months.map((m) => ({ month: m, count: monthly[m] || 0, completed: completedMonthly[m] || 0 })),
      inquiriesByType: { general: 0, purchase: 0, ...toMap(inqByType) },
      purchaseInterests: {
        total: Object.values(purchaseByStatus).reduce((a, b) => a + b, 0),
        byStatus: Object.fromEntries(Inquiry.STATUSES.map((s) => [s, purchaseByStatus[s] || 0])),
        offers: {
          count: offerAgg[0]?.count || 0,
          totalAmount: offerAgg[0]?.total || 0,
          averageAmount: Math.round(offerAgg[0]?.avg || 0),
          highestAmount: offerAgg[0]?.max || 0,
        },
      },
      viewingFeeRevenue: { total: revenueAgg[0]?.total || 0, paidCount: revenueAgg[0]?.count || 0, currency: 'KES' },
      recentViewings,
      recentInquiries,
    },
  });
});

// POST /api/admin/jobs/reminders - run the reminder job now (handy for demos)
exports.runReminders = asyncHandler(async (req, res) => {
  const { sendViewingReminders } = require('../jobs/reminders');
  const result = await sendViewingReminders();
  res.json({ success: true, data: result, message: `${result.sent} reminder(s) sent` });
});

// GET /api/admin/users?q=&role=&page=&limit=
exports.listUsers = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});

// PUT /api/admin/users/:id/role
exports.changeUserRole = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) throw ApiError.badRequest('You cannot change your own role');
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  user.role = req.body.role;
  await user.save();
  res.json({ success: true, data: user, message: `Role changed to ${user.role}` });
});

// DELETE /api/admin/users/:id
// Removes the user's own viewings and inquiries; listings they managed are reassigned to the admin.
exports.deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) throw ApiError.badRequest('You cannot delete your own account');
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  const [, , reassigned] = await Promise.all([
    Viewing.deleteMany({ user: user._id }),
    Inquiry.deleteMany({ user: user._id }),
    Property.updateMany({ agent: user._id }, { agent: req.user._id }),
    Viewing.updateMany({ agent: user._id }, { agent: req.user._id }),
    Inquiry.updateMany({ agent: user._id }, { agent: req.user._id }),
  ]);
  await user.deleteOne();
  res.json({
    success: true,
    message: reassigned.modifiedCount ? `User deleted; ${reassigned.modifiedCount} listing(s) reassigned to you` : 'User deleted',
  });
});
