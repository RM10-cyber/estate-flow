const { body, param } = require('express-validator');

const mongoId = (name, label = name) => param(name).isMongoId().withMessage(`Invalid ${label} id`);

const strongPassword = (field = 'password') => body(field)
  .isString().withMessage('Password is required')
  .isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters')
  .matches(/[a-z]/).withMessage('Password must contain a lowercase letter')
  .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
  .matches(/\d/).withMessage('Password must contain a number');

const email = (field = 'email') => body(field)
  .trim().notEmpty().withMessage('Email is required')
  .isEmail().withMessage('Email is invalid')
  .normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false });

const phone = (field = 'phone') => body(field)
  .optional({ values: 'falsy' }).trim()
  .matches(/^\+?[0-9 ()-]{7,20}$/).withMessage('Phone number is invalid');

module.exports = { mongoId, strongPassword, email, phone };
