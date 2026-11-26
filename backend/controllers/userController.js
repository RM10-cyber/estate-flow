const User = require('../models/User');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendAuthResponse } = require('../utils/token');

// GET /api/users/favorites
exports.getFavorites = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate({
    path: 'favorites',
    populate: { path: 'agent', select: 'name email phone' },
  });
  res.json({ success: true, data: user.favorites });
});

// POST /api/users/favorites/:propertyId
exports.addFavorite = asyncHandler(async (req, res) => {
  if (!(await Property.exists({ _id: req.params.propertyId }))) throw ApiError.notFound('Property not found');
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $addToSet: { favorites: req.params.propertyId } },
    { returnDocument: 'after' }
  );
  res.json({ success: true, data: user.favorites, message: 'Added to favorites' });
});

// DELETE /api/users/favorites/:propertyId
exports.removeFavorite = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $pull: { favorites: req.params.propertyId } },
    { returnDocument: 'after' }
  );
  res.json({ success: true, data: user.favorites, message: 'Removed from favorites' });
});

// PUT /api/users/me - update own profile (role and email are not editable here)
exports.updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  for (const key of ['name', 'phone', 'avatar']) {
    if (req.body[key] !== undefined) user[key] = req.body[key];
  }
  await user.save();
  res.json({ success: true, data: user, message: 'Profile updated' });
});

// PUT /api/users/me/password - change password (re-issues the session cookie)
exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(req.body.currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect', [{ field: 'currentPassword', message: 'Current password is incorrect' }]);
  }
  user.password = req.body.newPassword;
  await user.save();
  user.password = undefined;
  sendAuthResponse(res, user, 200, 'Password changed');
});
