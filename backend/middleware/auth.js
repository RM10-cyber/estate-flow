const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function readToken(req) {
  if (req.cookies && req.cookies[config.jwt.cookieName]) return req.cookies[config.jwt.cookieName];
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7); // handy for Postman
  return null;
}

async function loadUser(token) {
  const decoded = jwt.verify(token, config.jwt.secret);
  const user = await User.findById(decoded.id).select('+passwordChangedAt');
  if (!user) throw ApiError.unauthorized('The account for this session no longer exists.');
  if (user.changedPasswordAfter(decoded.iat)) throw ApiError.unauthorized('Password changed recently. Please log in again.');
  return user;
}

// Requires a valid session (401 otherwise) and sets req.user.
const protect = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (!token) throw ApiError.unauthorized();
  req.user = await loadUser(token);
  next();
});

// Sets req.user when a valid session exists, but lets guests through.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (token) {
    try { req.user = await loadUser(token); } catch { req.user = undefined; }
  }
  next();
});

// Role guard, use after protect: authorize('agent', 'admin').
const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden(`This action requires role: ${roles.join(' or ')}`));
  next();
};

module.exports = { protect, optionalAuth, authorize };
