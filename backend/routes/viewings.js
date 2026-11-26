const router = require('express').Router();
const ctrl = require('../controllers/viewingController');
const v = require('../middleware/validators/viewing');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.post('/', v.create, ctrl.createViewing);
router.get('/', v.list, ctrl.listViewings);
router.get('/:id', v.byId, ctrl.getViewing);
router.put('/:id/status', authorize('agent', 'admin'), v.updateStatus, ctrl.updateViewingStatus);
router.put('/:id/cancel', v.cancel, ctrl.cancelViewing);
router.post('/:id/pay', v.pay, ctrl.payViewingFee);

module.exports = router;
