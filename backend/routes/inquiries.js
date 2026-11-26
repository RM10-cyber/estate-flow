const router = require('express').Router();
const ctrl = require('../controllers/inquiryController');
const v = require('../middleware/validators/inquiry');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const ApiError = require('../utils/ApiError');

// Guests making an offer get 401 before validation, so the client can redirect to login.
const requireLoginForPurchase = (req, res, next) => (req.body?.type === 'purchase' && !req.user
  ? next(ApiError.unauthorized('Log in or create an account to make an offer'))
  : next());

// Public for type=general (Contact page); type=purchase requires login.
router.post('/', optionalAuth, requireLoginForPurchase, v.create, ctrl.createInquiry);

router.get('/', protect, v.list, ctrl.listInquiries);
router.get('/:id', protect, v.byId, ctrl.getInquiry);
router.put('/:id/status', protect, authorize('agent', 'admin'), v.updateStatus, ctrl.updateInquiryStatus);
router.delete('/:id', protect, v.byId, ctrl.deleteInquiry);

module.exports = router;
