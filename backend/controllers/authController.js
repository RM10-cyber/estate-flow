const crypto = require('crypto');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendAuthResponse, clearAuthCookie } = require('../utils/token');
const { sendInBackground } = require('../utils/sendEmail');
const templates = require('../utils/emailTemplates');

// POST /api/auth/register  (public) - always creates role "user"; admins promote agents.
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');
  const user = await User.create({ name, email, password, phone });
  sendInBackground({ to: user.email, ...templates.welcome(user) });
  sendAuthResponse(res, user, 201, 'Account created');
});

// POST /api/auth/login  (public)
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw ApiError.unauthorized('Invalid email or password');
  user.password = undefined;
  sendAuthResponse(res, user, 200, 'Logged in');
});

// POST /api/auth/logout
exports.logout = (req, res) => {
  clearAuthCookie(res);
  res.json({ success: true, message: 'Logged out' });
};

// GET /api/auth/me  (protected)
exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user.toJSON() });
});

// POST /api/auth/forgot-password  (public) - same response whether or not the email exists.
exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const token = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });
    sendInBackground({ to: user.email, ...templates.passwordReset(user, token) });
  }
  res.json({ success: true, message: 'If an account exists for this email, a reset link has been sent.' });
});

// PUT /api/auth/reset-password/:token  (public) - token is single use and expires after 10 minutes.
exports.resetPassword = asyncHandler(async (req, res) => {
  const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({ resetPasswordToken: hashed, resetPasswordExpire: { $gt: new Date() } });
  if (!user) throw ApiError.badRequest('Reset link is invalid or has expired');
  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();
  sendAuthResponse(res, user, 200, 'Password updated');
});
