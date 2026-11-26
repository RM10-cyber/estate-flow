const { body, query } = require('express-validator');
const validate = require('../validate');
const Viewing = require('../../models/Viewing');
const { mongoId } = require('./common');
const { normalizePhone } = require('../../utils/mpesa');

module.exports = {
  availability: [
    mongoId('id', 'property'),
    query('date').exists({ values: 'falsy' }).withMessage('date is required (YYYY-MM-DD)')
      .matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('date must be YYYY-MM-DD'),
    validate,
  ],
  create: [
    body('property').exists({ values: 'falsy' }).withMessage('Property is required').isMongoId().withMessage('Invalid property id'),
    body('date').exists({ values: 'falsy' }).withMessage('Date is required').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD'),
    body('timeSlot').exists({ values: 'falsy' }).withMessage('Time slot is required')
      .matches(/^\d{2}:\d{2}-\d{2}:\d{2}$/).withMessage('Time slot must look like 09:00-10:00'),
    body('message').optional().isString().trim().isLength({ max: 1000 }).withMessage('Message must be at most 1000 characters'),
    validate,
  ],
  list: [
    query('status').optional().custom((v) => String(v).split(',').every((s) => Viewing.STATUSES.includes(s)))
      .withMessage(`status must be one of: ${Viewing.STATUSES.join(', ')}`),
    query('upcoming').optional().isBoolean(),
    query('property').optional().isMongoId(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
  byId: [mongoId('id', 'viewing'), validate],
  pay: [
    mongoId('id', 'viewing'),
    body('phone').exists({ values: 'falsy' }).withMessage('M-Pesa phone number is required')
      .bail().isString().trim().custom((v) => Boolean(normalizePhone(v))).withMessage('Enter a valid Safaricom number, e.g. 0712 345 678'),
    validate,
  ],
  updateStatus: [
    mongoId('id', 'viewing'),
    body('status').isIn(['confirmed', 'declined', 'completed']).withMessage('Status must be confirmed, declined or completed'),
    body('note').optional().isString().trim().isLength({ max: 500 }).withMessage('Note must be at most 500 characters'),
    validate,
  ],
  cancel: [
    mongoId('id', 'viewing'),
    body('reason').optional().isString().trim().isLength({ max: 500 }),
    validate,
  ],
};
