const Property = require('../models/Property');
const User = require('../models/User');
const Viewing = require('../models/Viewing');
const Inquiry = require('../models/Inquiry');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const AGENT_FIELDS = 'name email phone avatar';
const EDITABLE = ['title', 'description', 'price', 'type', 'status', 'city', 'address', 'bedrooms', 'bathrooms', 'area', 'images', 'amenities', 'featured'];
const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { price: 1, createdAt: -1 },
  price: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  '-price': { price: -1, createdAt: -1 },
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

const isOwnerOrAdmin = (property, user) => user.role === 'admin'
  || (user.role === 'agent' && property.agent && property.agent.toString() === user._id.toString());

// GET /api/properties  (public) - search, filter, sort, paginate
exports.listProperties = asyncHandler(async (req, res) => {
  const { q, city, type, status, minPrice, maxPrice, bedrooms, bathrooms, featured, agent, sort = 'newest' } = req.query;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 12;

  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { city: rx }, { address: rx }, { amenities: rx }];
  }
  if (city) filter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
  if (type) filter.type = { $in: type.split(',') };
  if (status) filter.status = { $in: status.split(',') };
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) throw ApiError.badRequest('minPrice cannot be greater than maxPrice');
  }
  if (bedrooms) filter.bedrooms = { $gte: Number(bedrooms) };
  if (bathrooms) filter.bathrooms = { $gte: Number(bathrooms) };
  if (featured !== undefined) filter.featured = featured === 'true' || featured === true;
  if (agent === 'me') {
    if (!req.user) throw ApiError.unauthorized();
    filter.agent = req.user._id;
  } else if (agent) {
    filter.agent = agent;
  }

  const [items, total] = await Promise.all([
    Property.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit).populate('agent', AGENT_FIELDS).lean(),
    Property.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

// GET /api/properties/filters  (public) - values for filter dropdowns
exports.getFilterOptions = asyncHandler(async (req, res) => {
  const [cities, priceRange] = await Promise.all([
    Property.distinct('city'),
    Property.aggregate([{ $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }]),
  ]);
  res.json({
    success: true,
    data: {
      cities: cities.sort(),
      types: Property.TYPES,
      statuses: Property.STATUSES,
      price: { min: priceRange[0]?.min ?? 0, max: priceRange[0]?.max ?? 0 },
    },
  });
});

// GET /api/properties/:id  (public)
exports.getProperty = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id).populate('agent', AGENT_FIELDS);
  if (!property) throw ApiError.notFound('Property not found');
  res.json({ success: true, data: property });
});

async function resolveAgent(req, requestedAgentId) {
  if (req.user.role !== 'admin' || !requestedAgentId) return req.user._id;
  const agent = await User.findById(requestedAgentId);
  if (!agent || !['agent', 'admin'].includes(agent.role)) throw ApiError.badRequest('Assigned agent must be an agent or admin account');
  return agent._id;
}

// POST /api/properties  (agent, admin) - agents always own what they create
exports.createProperty = asyncHandler(async (req, res) => {
  const data = pick(req.body, EDITABLE);
  data.agent = await resolveAgent(req, req.body.agent);
  const property = await Property.create(data);
  await property.populate('agent', AGENT_FIELDS);
  res.status(201).json({ success: true, data: property, message: 'Property created' });
});

// PUT /api/properties/:id  (owner agent, admin)
exports.updateProperty = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id);
  if (!property) throw ApiError.notFound('Property not found');
  if (!isOwnerOrAdmin(property, req.user)) throw ApiError.forbidden('You can only edit your own listings');

  Object.assign(property, pick(req.body, EDITABLE));
  if (req.body.agent && req.user.role === 'admin') property.agent = await resolveAgent(req, req.body.agent);
  await property.save();
  await property.populate('agent', AGENT_FIELDS);
  res.json({ success: true, data: property, message: 'Property updated' });
});

// DELETE /api/properties/:id  (owner agent, admin) - also removes its viewings, inquiries and favorites
exports.deleteProperty = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id);
  if (!property) throw ApiError.notFound('Property not found');
  if (!isOwnerOrAdmin(property, req.user)) throw ApiError.forbidden('You can only delete your own listings');

  await Promise.all([
    Viewing.deleteMany({ property: property._id }),
    Inquiry.deleteMany({ property: property._id }),
    User.updateMany({ favorites: property._id }, { $pull: { favorites: property._id } }),
  ]);
  await property.deleteOne();
  res.json({ success: true, message: 'Property deleted' });
});

exports.isOwnerOrAdmin = isOwnerOrAdmin;
