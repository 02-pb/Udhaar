// routes/dashboard.js
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const auth = require('../middleware/auth'); // middleware to set req.user

// GET dashboard data for logged-in user
router.get('/', auth, dashboardController.getDashboardData);


module.exports = router;
