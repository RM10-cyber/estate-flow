const { body, query } = require('express-validator');
const validate = require('../validate');
const Property = require('../../models/Property');
const { mongoId } = require('./common');

// Builds the body rules; for updates every field becomes optional.
function propertyBody(isUpdate) {
  const req = (chain, msg) => (isUpdate ? chain.optional() : chain.exists({ values: 'falsy' }).withMessage(msg));
  return [
    req(body('title'), 'Title is required').isString().trim().isLength({ min: 3, max: 120 }).withMessage('Title must be 3-120 characters'),
    req(body('description'), 'Description is required').isString().trim().isLength({ min: 10, max: 5000 }).withMessage('Description must be 10-5000 characters'),
    req(body('price'), 'Price is required').isFloat({ min: 0 }).withMessage('Price must be a positive number').toFloat(),
    req(body('type'), 'Type is required').isIn(Property.TYPES).withMessage(`Type must be one of: ${Property.TYPES.join(', ')}`),
    body('status').optional().isIn(Property.STATUSES).withMessage(`Status must be one of: ${Property.STATUSES.join(', ')}`),
    req(body('city'), 'City is required').isString().trim().isLength({ min: 2, max: 60 }).withMessage('City must be 2-60 characters'),
    req(body('address'), 'Address is required').isString().trim().isLength({ min: 3, max: 160 }).withMessage('Address must be 3-160 characters'),
    body('bedrooms').optional().isInt({ min: 0, max: 50 }).withMessage('Bedrooms must be a whole number 0-50').toInt(),
    body('bathrooms').optional().isInt({ min: 0, max: 50 }).withMessage('Bathrooms must be a whole number 0-50').toInt(),
    body('area').optional().isFloat({ min: 0 }).withMessage('Area must be a positive number').toFloat(),
    body('images').optional().isArray({ max: 20 }).withMessage('Images must be a list (max 20)'),
    body('images.*').isString().trim().isLength({ min: 1, max: 500 }).withMessage('Each image must be a URL or path'),
    body('amenities').optional().isArray({ max: 40 }).withMessage('Amenities must be a list (max 40)'),
    body('amenities.*').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Each amenity must be 1-60 characters'),
    body('featured').optional().isBoolean().withMessage('Featured must be true or false').toBoolean(),
    body('agent').optional().isMongoId().withMessage('Invalid agent id'),
  ];
}

const list = [
  query('q').optional().isString().trim().isLength({ max: 100 }),
  query('city').optional().isString().trim().isLength({ max: 60 }),
  query('type').optional().custom((v) => String(v).split(',').every((t) => Property.TYPES.includes(t)))
    .withMessage(`Type must be one of: ${Property.TYPES.join(', ')}`),
  query('status').optional().custom((v) => String(v).split(',').every((s) => Property.STATUSES.includes(s)))
    .withMessage(`Status must be one of: ${Property.STATUSES.join(', ')}`),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be a positive number'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be a positive number'),
  query('bedrooms').optional().isInt({ min: 0 }).withMessage('bedrooms must be a whole number'),
  query('bathrooms').optional().isInt({ min: 0 }).withMessage('bathrooms must be a whole number'),
  query('featured').optional().isBoolean(),
  query('agent').optional().custom((v) => v === 'me' || /^[a-f\d]{24}$/i.test(v)).withMessage('agent must be an id or "me"'),
  query('sort').optional().isIn(['newest', 'oldest', 'price_asc', 'price_desc', 'price', '-price']).withMessage('Invalid sort'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be 1 or more'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit must be 1-50'),
  validate,
];

module.exports = {
  list,
  byId: [mongoId('id', 'property'), validate],
  create: [...propertyBody(false), validate],
  update: [mongoId('id', 'property'), ...propertyBody(true), validate],
};
