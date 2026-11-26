const router = require('express').Router();
const { query } = require('express-validator');
const ctrl = require('../controllers/adminController');
const v = require('../middleware/validators/user');
const validate = require('../middleware/validate');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/stats', ctrl.getStats);
router.post('/jobs/reminders', ctrl.runReminders);
router.get('/users', [
  query('role').optional().isIn(User.ROLES),
  query('q').optional().isString().trim().isLength({ max: 100 }),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  validate,
], ctrl.listUsers);
router.put('/users/:id/role', v.changeRole, ctrl.changeUserRole);
router.delete('/users/:id', v.byId, ctrl.deleteUser);

module.exports = router;
