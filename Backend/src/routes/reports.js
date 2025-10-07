const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const ctrl = require('../controllers/reportController');

router.get('/daily', auth, ctrl.daily);
router.get('/monthly', auth, ctrl.monthly);
router.get('/top-customers', auth, ctrl.topCustomers);
router.get('/low-stock', auth, ctrl.lowStock);

module.exports = router;
