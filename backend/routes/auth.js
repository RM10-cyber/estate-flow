const router = require('express').Router();
const ctrl = require('../controllers/authController');
const v = require('../middleware/validators/auth');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

router.post('/register', authLimiter, v.register, ctrl.register);
router.post('/login', authLimiter, v.login, ctrl.login);
router.post('/logout', ctrl.logout);
router.get('/me', protect, ctrl.me);
router.post('/forgot-password', authLimiter, v.forgotPassword, ctrl.forgotPassword);
router.put('/reset-password/:token', authLimiter, v.resetPassword, ctrl.resetPassword);

module.exports = router;
