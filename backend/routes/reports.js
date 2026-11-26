const router = require('express').Router();
const { param, query } = require('express-validator');
const ctrl = require('../controllers/reportController');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

router.get('/:entity', protect, authorize('admin'), [
  param('entity').isIn(ctrl.ENTITIES).withMessage(`Report must be one of: ${ctrl.ENTITIES.join(', ')}`),
  query('format').optional().isIn(['csv', 'pdf']).withMessage('format must be csv or pdf'),
  query('from').optional().isISO8601({ strict: true }).withMessage('from must be YYYY-MM-DD'),
  query('to').optional().isISO8601({ strict: true }).withMessage('to must be YYYY-MM-DD'),
  query('status').optional().isString().isLength({ max: 20 }),
  query('type').optional().isString().isLength({ max: 20 }),
  validate,
], ctrl.generateReport);

module.exports = router;
