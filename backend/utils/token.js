const jwt = require('jsonwebtoken');
const config = require('../config');

const cookieOptions = () => ({
  httpOnly: true,
  secure: config.isProd || config.jwt.sameSite === 'none',
  sameSite: config.jwt.sameSite,
  path: '/',
});

const signToken = (user) => jwt.sign({ id: user._id.toString(), role: user.role }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });

// Signs a JWT, sets it as an httpOnly cookie and sends the user (never the token) in the body.
function sendAuthResponse(res, user, status = 200, message) {
  res.cookie(config.jwt.cookieName, signToken(user), { ...cookieOptions(), maxAge: config.jwt.cookieMaxAgeMs });
  const body = { success: true, data: user.toJSON() };
  if (message) body.message = message;
  res.status(status).json(body);
}

function clearAuthCookie(res) {
  res.clearCookie(config.jwt.cookieName, cookieOptions());
}

module.exports = { signToken, sendAuthResponse, clearAuthCookie };
