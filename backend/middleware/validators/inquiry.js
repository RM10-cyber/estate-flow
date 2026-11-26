const { body, query } = require('express-validator');
const validate = require('../validate');
const Inquiry = require('../../models/Inquiry');
const { mongoId, phone } = require('./common');

const isGuest = (value, { req }) => !req.user;

module.exports = {
  create: [
    body('type').optional().isIn(Inquiry.TYPES).withMessage('Type must be general or purchase'),
    body('property').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid property id'),
    body('name').if(isGuest).trim().notEmpty().withMessage('Name is required'),
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'),
    body('email').if(isGuest).trim().notEmpty().withMessage('Email is required'),
    body('email').optional({ values: 'falsy' }).trim().isEmail().withMessage('Email is invalid').normalizeEmail({ gmail_remove_dots: false }),
    phone(),
    body('subject').optional().isString().trim().isLength({ max: 150 }).withMessage('Subject must be at most 150 characters'),
    body('message').exists({ values: 'falsy' }).withMessage('Message is required')
      .isString().trim().isLength({ min: 5, max: 2000 }).withMessage('Message must be 5-2000 characters'),
    body('offerAmount').optional({ values: 'null' }).isFloat({ gt: 0 }).withMessage('Offer must be a positive number').toFloat(),
    validate,
  ],
  list: [
    query('type').optional().isIn(Inquiry.TYPES),
    query('status').optional().isIn(Inquiry.STATUSES),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  byId: [mongoId('id', 'inquiry'), validate],
  updateStatus: [
    mongoId('id', 'inquiry'),
    body('status').isIn(Inquiry.STATUSES).withMessage(`Status must be one of: ${Inquiry.STATUSES.join(', ')}`),
    validate,
  ],
};
