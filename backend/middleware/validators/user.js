const { body } = require('express-validator');
const validate = require('../validate');
const User = require('../../models/User');
const { mongoId, phone, strongPassword } = require('./common');

module.exports = {
  favorite: [mongoId('propertyId', 'property'), validate],
  updateProfile: [
    body('name').optional().isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'),
    phone(),
    body('avatar').optional().isString().trim().isLength({ max: 500 }).withMessage('Avatar must be a URL or path'),
    validate,
  ],
  changePassword: [
    body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
    strongPassword('newPassword'),
    validate,
  ],
  changeRole: [
    mongoId('id', 'user'),
    body('role').isIn(User.ROLES).withMessage(`Role must be one of: ${User.ROLES.join(', ')}`),
    validate,
  ],
  byId: [mongoId('id', 'user'), validate],
};
