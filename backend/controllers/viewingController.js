const config = require('../config');
const Viewing = require('../models/Viewing');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { allSlots, dateOnly, slotStart, isClosedDay, isValidDateString, checkBookable } = require('../utils/slots');
const { sendInBackground } = require('../utils/sendEmail');
const templates = require('../utils/emailTemplates');

const PEOPLE = 'name email phone';
const PROPERTY_FIELDS = 'title city address price images type status';

const populateViewing = (q) => q
  .populate('property', PROPERTY_FIELDS)
  .populate('user', PEOPLE)
  .populate('agent', PEOPLE);

const sameId = (a, b) => a && b && a.toString() === (b._id || b).toString();

function canSee(viewing, user) {
  if (user.role === 'admin') return true;
  return sameId(viewing.user._id || viewing.user, user._id) || sameId(viewing.agent?._id || viewing.agent, user._id);
}

// GET /api/properties/:id/availability?date=YYYY-MM-DD  (public)
exports.getAvailability = asyncHandler(async (req, res) => {
  const { date } = req.query;
  if (!isValidDateString(date)) throw ApiError.badRequest('date must be a real date in YYYY-MM-DD format');
  const property = await Property.findById(req.params.id).select('_id status');
  if (!property) throw ApiError.notFound('Property not found');

  const closed = isClosedDay(date);
  const booked = closed ? [] : await Viewing.find({ property: property._id, date: dateOnly(date), active: true }).distinct('timeSlot');
  const now = new Date();
  const slots = allSlots().map((timeSlot) => {
    let reason = null;
    if (closed) reason = 'closed';
    else if (booked.includes(timeSlot)) reason = 'booked';
    else if (checkBookable(date, timeSlot, now)) reason = slotStart(date, timeSlot) <= now ? 'past' : 'unavailable';
    return { timeSlot, available: !reason, ...(reason && { reason }) };
  });

  res.json({
    success: true,
    data: { date, closed, viewingFee: config.viewing.fee, slots, availableCount: slots.filter((s) => s.available).length },
  });
});

// POST /api/viewings  (logged-in users) - book a viewing slot
exports.createViewing = asyncHandler(async (req, res) => {
  const { property: propertyId, date, timeSlot, message } = req.body;

  const property = await Property.findById(propertyId).populate('agent', PEOPLE);
  if (!property) throw ApiError.notFound('Property not found');
  if (['sold', 'rented'].includes(property.status)) throw ApiError.badRequest('This property is no longer available for viewings');
  if (sameId(property.agent?._id, req.user._id)) throw ApiError.badRequest('You cannot book a viewing of your own listing');

  const problem = checkBookable(date, timeSlot);
  if (problem) throw ApiError.badRequest(problem, [{ field: /slot/i.test(problem) ? 'timeSlot' : 'date', message: problem }]);

  const taken = await Viewing.exists({ property: property._id, date: dateOnly(date), timeSlot, active: true });
  if (taken) throw ApiError.conflict('This time slot is already booked. Please choose another one.');

  const fee = config.viewing.fee;
  let viewing;
  try {
    viewing = await Viewing.create({
      property: property._id,
      user: req.user._id,
      agent: property.agent?._id,
      date: dateOnly(date),
      timeSlot,
      startsAt: slotStart(date, timeSlot),
      message,
      fee: { amount: fee, paymentStatus: fee > 0 ? 'pending' : 'none' },
    });
  } catch (err) {
    if (err.code === 11000) throw ApiError.conflict('This time slot was just booked. Please choose another one.');
    throw err;
  }

  const user = req.user;
  const agent = property.agent;
  sendInBackground({ to: user.email, ...templates.viewingRequestedUser(viewing, property, user, agent) });
  const agentMail = templates.viewingRequestedAgent(viewing, property, user, agent);
  if (agent?.email) sendInBackground({ to: agent.email, ...agentMail });
  if (config.email.adminEmail && config.email.adminEmail !== agent?.email) {
    sendInBackground({ to: config.email.adminEmail, ...agentMail, subject: `[Admin copy] ${agentMail.subject}` });
  }

  await populateViewing(Viewing.findById(viewing._id)).then((v) => { viewing = v; });
  res.status(201).json({
    success: true,
    data: viewing,
    message: fee > 0 ? 'Viewing requested. Please pay the viewing fee to complete your booking.' : 'Viewing requested. The agent will confirm it soon.',
  });
});

// GET /api/viewings  - user: own, agent: assigned to them, admin: all
exports.listViewings = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const filter = {};
  if (req.user.role === 'user') filter.user = req.user._id;
  else if (req.user.role === 'agent') filter.agent = req.user._id;
  if (req.query.status) filter.status = { $in: req.query.status.split(',') };
  if (req.query.property) filter.property = req.query.property;
  const upcoming = req.query.upcoming === 'true';
  if (upcoming) filter.startsAt = { $gte: new Date() };

  const [items, total] = await Promise.all([
    populateViewing(Viewing.find(filter).sort({ startsAt: upcoming ? 1 : -1 }).skip((page - 1) * limit).limit(limit)),
    Viewing.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});

// GET /api/viewings/:id  - participants and admin
exports.getViewing = asyncHandler(async (req, res) => {
  const viewing = await populateViewing(Viewing.findById(req.params.id));
  if (!viewing) throw ApiError.notFound('Viewing not found');
  if (!canSee(viewing, req.user)) throw ApiError.forbidden('You cannot view this booking');
  res.json({ success: true, data: viewing });
});

const TRANSITIONS = {
  confirmed: ['requested'],
  declined: ['requested', 'confirmed'],
  completed: ['confirmed'],
};

async function notifyStatus(viewing) {
  const v = await populateViewing(Viewing.findById(viewing._id));
  if (!v || !v.user) return;
  sendInBackground({ to: v.user.email, ...templates.viewingStatus(v, v.property, v.user, v.agent) });
  return v;
}

// PUT /api/viewings/:id/status  (assigned agent or admin): confirm | decline | complete
exports.updateViewingStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const viewing = await Viewing.findById(req.params.id);
  if (!viewing) throw ApiError.notFound('Viewing not found');
  if (req.user.role !== 'admin' && !sameId(viewing.agent, req.user._id)) {
    throw ApiError.forbidden('Only the assigned agent or an admin can update this viewing');
  }
  if (!TRANSITIONS[status].includes(viewing.status)) {
    throw ApiError.badRequest(`Cannot change a ${viewing.status} viewing to ${status}`);
  }
  const now = new Date();
  if (status === 'confirmed' && viewing.startsAt <= now) throw ApiError.badRequest('This viewing time has already passed');
  if (status === 'completed' && viewing.startsAt > now) throw ApiError.badRequest('A viewing can only be completed after it has started');

  viewing.status = status;
  if (note !== undefined) viewing.statusNote = note;
  await viewing.save();
  const populated = await notifyStatus(viewing);
  res.json({ success: true, data: populated, message: `Viewing ${status}` });
});

// PUT /api/viewings/:id/cancel  (the user who booked it, or admin)
exports.cancelViewing = asyncHandler(async (req, res) => {
  const viewing = await Viewing.findById(req.params.id);
  if (!viewing) throw ApiError.notFound('Viewing not found');
  if (req.user.role !== 'admin' && !sameId(viewing.user, req.user._id)) {
    throw ApiError.forbidden('You can only cancel your own viewings');
  }
  if (!['requested', 'confirmed'].includes(viewing.status)) throw ApiError.badRequest(`A ${viewing.status} viewing cannot be cancelled`);
  if (viewing.startsAt <= new Date()) throw ApiError.badRequest('This viewing has already started or passed');

  viewing.status = 'cancelled';
  if (req.body?.reason) viewing.statusNote = req.body.reason;
  await viewing.save();
  const populated = await notifyStatus(viewing);
  if (populated?.agent?.email) {
    const mail = templates.viewingStatus(populated, populated.property, { name: populated.agent.name }, populated.agent);
    sendInBackground({ to: populated.agent.email, ...mail, subject: `Viewing cancelled by client: ${populated.property.title}` });
  }
  res.json({ success: true, data: populated, message: 'Viewing cancelled' });
});

exports.populateViewing = populateViewing;
