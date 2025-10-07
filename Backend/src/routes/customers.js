const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const auth = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user._id;
    const transactions = await Transaction.find({
      $or: [{ fromUser: userId }, { toUser: userId }]
    });

    const customerIds = new Set();
    transactions.forEach(tx => {
      if (tx.fromUser.toString() !== userId.toString()) customerIds.add(tx.fromUser.toString());
      if (tx.toUser.toString() !== userId.toString()) customerIds.add(tx.toUser.toString());
    });

    const customers = await User.find({ _id: { $in: Array.from(customerIds) } })
      .select('shopName ownerName email phone');

    res.json(customers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; // ✅ must export the router
