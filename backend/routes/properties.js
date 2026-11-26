const router = require('express').Router();
const ctrl = require('../controllers/propertyController');
const v = require('../middleware/validators/property');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

// Public (guests can browse): list/search/filter, filter options, details
router.get('/', optionalAuth, v.list, ctrl.listProperties);
router.get('/filters', ctrl.getFilterOptions);
router.get('/:id', v.byId, ctrl.getProperty);

// Agents/admins manage listings
router.post('/', protect, authorize('agent', 'admin'), v.create, ctrl.createProperty);
router.put('/:id', protect, authorize('agent', 'admin'), v.update, ctrl.updateProperty);
router.delete('/:id', protect, authorize('agent', 'admin'), v.byId, ctrl.deleteProperty);

module.exports = router;
