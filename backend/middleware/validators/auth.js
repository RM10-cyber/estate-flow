const { body, param } = require('express-validator');
const validate = require('../validate');
const { strongPassword, email, phone } = require('./common');

const name = body('name').trim().notEmpty().withMessage('Name is required')
  .isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters');

module.exports = {
  register: [name, email(), strongPassword(), phone(), validate],
  login: [
    email(),
    body('password').isString().notEmpty().withMessage('Password is required'),
    validate,
  ],
  forgotPassword: [email(), validate],
  resetPassword: [
    param('token').isHexadecimal().isLength({ min: 64, max: 64 }).withMessage('Reset link is invalid'),
    strongPassword(),
    validate,
  ],
};
