// routes/transactionRoutes.js
const express = require('express');
const { body, param } = require('express-validator');
const router = express.Router();
const auth = require('../middleware/auth');
const ctrl = require('../controllers/transactionController');

// Create new transaction (Udhaar)
router.post('/', auth, [
  body('toUser').notEmpty().withMessage('toUser required'),
  body('amount').isNumeric().withMessage('amount numeric'),
  body('items').optional().isArray()
], ctrl.createTransaction);
// Create a claim
router.post('/claim', auth, [
  body('toUser').notEmpty().withMessage('toUser required'),
  body('amount').isNumeric().withMessage('amount numeric'),
  body('items').optional().isArray()
], ctrl.createClaim);

// Get all claims
router.get('/claim', auth, ctrl.getClaims);
router.get('/', auth, ctrl.getAllTransactions);
// Get all transactions (optional limit)
router.get('/', auth, ctrl.getPending); // or create a proper ctrl.getAllTransactions()

// Status change routes
router.put('/:id/confirm', auth, [param('id').isMongoId()], ctrl.confirmTransaction);
router.put('/:id/reject', auth, [param('id').isMongoId()], ctrl.rejectTransaction);
router.put('/:id/markPaid', auth, [param('id').isMongoId()], ctrl.markPaid);
// GET /api/transactions/pending-claims - Get claims where current user is the buyer
// PUT /api/transactions/:id/confirm - Confirm a claim
// PUT /api/transactions/:id/reject - Reject a claim
// Filtered routes
router.get('/my-credits', auth, ctrl.getMyCredits);
router.get('/my-debts', auth, ctrl.getMyDebts);
router.get('/pending', auth, ctrl.getPending);
// Get pending claims where current user is the buyer
router.get('/pending-claims', auth, ctrl.getPendingClaims);

//router.get('/claim', auth, ctrl.getClaims);
module.exports = router;
