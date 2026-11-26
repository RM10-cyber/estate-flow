const router = require('express').Router();
const ctrl = require('../controllers/userController');
const v = require('../middleware/validators/user');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/favorites', ctrl.getFavorites);
router.post('/favorites/:propertyId', v.favorite, ctrl.addFavorite);
router.delete('/favorites/:propertyId', v.favorite, ctrl.removeFavorite);

router.put('/me', v.updateProfile, ctrl.updateProfile);
router.put('/me/password', v.changePassword, ctrl.changePassword);

module.exports = router;
