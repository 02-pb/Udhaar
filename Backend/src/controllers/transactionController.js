const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Inventory = require('../models/Inventory');
const Notification = require('../models/Notification');

// ---------------------- CREATE TRANSACTION ----------------------
exports.createTransaction = async (req, res, next) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) {
      return res.status(400).json({ errors: errs.array() });
    }

    const { toUser, fromUser, amount, items = [], notes, status } = req.body;
    const sellerId = req.user._id;

    // Determine roles: if fromUser is provided, it's a manual transaction
    const txFromUser = fromUser || sellerId; // buyer
    const txToUser = toUser || sellerId;     // seller

    // Prevent self-transactions
    if (txFromUser === txToUser) {
      return res.status(400).json({ message: 'Cannot create transaction to yourself' });
    }

    // Snapshot item names from inventory
    const itemsWithNames = await Promise.all(
      items.map(async (it) => {
        if (it.itemId) {
          const inv = await Inventory.findById(it.itemId);
          return { ...it, itemName: inv ? inv.itemName : undefined };
        }
        return it;
      })
    );

    const tx = await Transaction.create({
      fromUser: txFromUser,
      toUser: txToUser,
      amount,
      items: itemsWithNames,
      notes,
      status: status || 'pending',
      createdAt: new Date(),
      paidAt: status === 'paid' ? new Date() : null
    });

    // Notify the other user
    await Notification.create({
      userId: txToUser === sellerId ? txFromUser : txToUser,
      message: `New udhaar transaction of ₹${amount} ${status === 'paid' ? 'marked as paid' : 'pending'} from ${req.user.shopName || 'Seller'}.`
    });

    res.status(201).json(tx);
  } catch (err) {
    next(err);
  }
};


// ---------------------- CONFIRM TRANSACTION ----------------------
exports.confirmTransaction = async (req, res, next) => {
  try {
    const txId = req.params.id;
    const userId = req.user._id;

    const tx = await Transaction.findById(txId);
    if (!tx) return res.status(404).json({ message: 'Transaction not found' });
    if (!tx.toUser.equals(userId)) return res.status(403).json({ message: 'Only the buyer can confirm' });
    if (tx.status !== 'pending') return res.status(400).json({ message: 'Only pending transactions can be confirmed' });

    // Verify stock before reducing
    for (const it of tx.items) {
      if (!it.itemId) continue;
      const inv = await Inventory.findOne({ _id: it.itemId, userId: tx.fromUser });
      if (!inv) return res.status(400).json({ message: `Inventory item not found for ${it.itemName || it.itemId}` });
      if (inv.stockQty < it.qty) return res.status(400).json({ message: `Insufficient stock for ${inv.itemName}` });
    }

    // Deduct stock quantities
    for (const it of tx.items) {
      if (it.itemId) {
        await Inventory.findByIdAndUpdate(it.itemId, { $inc: { stockQty: -it.qty } });
      }
    }

    tx.status = 'confirmed';
    tx.confirmedAt = new Date();
    await tx.save();

    // Notify seller
    await Notification.create({
      userId: tx.fromUser,
      message: `Your udhaar claim (₹${tx.amount}) was confirmed by buyer.`
    });

    res.json(tx);
  } catch (err) {
    next(err);
  }
};

// ---------------------- CONFIRM CLAIM OR TRANSACTION ----------------------
exports.confirmTransaction = async (req, res, next) => {
  try {
    const txId = req.params.id;
    const userId = req.user._id;

    const tx = await Transaction.findById(txId);
    if (!tx) return res.status(404).json({ message: 'Transaction not found' });

    if (!tx.toUser.equals(userId))
      return res.status(403).json({ message: 'Only the buyer can confirm' });

    // Allow confirming 'pending' or 'claim'
    if (!['pending', 'claim'].includes(tx.status))
      return res.status(400).json({ message: 'Cannot confirm this transaction' });

    // -------------------- CASE 1: Claim confirmation --------------------
    if (tx.status === 'claim') {
      tx.status = 'confirmed';
      tx.confirmedAt = new Date();
      await tx.save();

      await Notification.create({
        userId: tx.fromUser,
        message: `Your udhaar claim of ₹${tx.amount} was confirmed by ${req.user.shopName || 'the buyer'}.`,
      });

      return res.json({ message: 'Claim confirmed successfully', tx });
    }

    // -------------------- CASE 2: Pending transaction confirmation --------------------
    if (tx.status === 'pending') {
      // (✅ Your original stock validation logic)
      for (const item of tx.items) {
        const inv = await Inventory.findOne({ _id: item.itemId, userId: tx.fromUser });
        if (!inv) {
          return res.status(400).json({ message: `Item not found: ${item.itemName}` });
        }
        if (inv.qty < item.qty) {
          return res.status(400).json({ message: `Insufficient stock for ${item.itemName}` });
        }
        inv.qty -= item.qty;
        await inv.save();
      }

      tx.status = 'confirmed';
      tx.confirmedAt = new Date();
      await tx.save();

      await Notification.create({
        userId: tx.fromUser,
        message: `Your transaction of ₹${tx.amount} was confirmed by ${req.user.shopName || 'the buyer'}.`,
      });

      return res.json({ message: 'Transaction confirmed successfully', tx });
    }
  } catch (err) {
    next(err);
  }
};


// ---------------------- REJECT CLAIM OR TRANSACTION ----------------------
exports.rejectTransaction = async (req, res, next) => {
  try {
    const txId = req.params.id;
    const userId = req.user._id;

    const tx = await Transaction.findById(txId);
    if (!tx) return res.status(404).json({ message: 'Transaction not found' });

    if (!tx.toUser.equals(userId))
      return res.status(403).json({ message: 'Only the buyer can reject' });

    if (!['pending', 'claim'].includes(tx.status))
      return res.status(400).json({ message: 'Cannot reject this transaction' });

    tx.status = 'rejected';
    tx.rejectedAt = new Date();
    await tx.save();

    await Notification.create({
      userId: tx.fromUser,
      message: `Your udhaar of ₹${tx.amount} was rejected by ${req.user.shopName || 'the buyer'}.`,
    });

    res.json({ message: 'Transaction rejected successfully', tx });
  } catch (err) {
    next(err);
  }
};


// ---------------------- MARK AS PAID ----------------------
exports.markPaid = async (req, res, next) => {
  try {
    const txId = req.params.id;
    const userId = req.user._id;

    const tx = await Transaction.findById(txId);
    if (!tx) return res.status(404).json({ message: 'Transaction not found' });

    if (!tx.toUser.equals(userId) && !tx.fromUser.equals(userId)) {
      return res.status(403).json({ message: 'Not authorized to mark this as paid' });
    }

    if (tx.status === 'paid') {
      return res.status(400).json({ message: 'Transaction already marked as paid' });
    }

    tx.status = 'paid';
    tx.paidAt = new Date();
    await tx.save();

    const otherUser = tx.fromUser.equals(userId) ? tx.toUser : tx.fromUser;
    await Notification.create({
      userId: otherUser,
      message: `Transaction (₹${tx.amount}) was marked as paid.`
    });

    res.json(tx);
  } catch (err) {
    next(err);
  }
};

// ---------------------- GET MY CREDITS ----------------------
exports.getMyCredits = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const txs = await Transaction.find({
      fromUser: userId,
      status: { $nin: ['paid', 'confirm', 'confirmed','pending'] }
    })
      .populate('toUser', 'shopName ownerName email phone')
      .sort({ createdAt: -1 });

    res.json(txs);
  } catch (err) {
    next(err);
  }
};

// ---------------------- GET MY DEBTS ----------------------
exports.getMyDebts = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const txs = await Transaction.find({
      toUser: userId,
      status: { $in: ['pending', 'confirmed', 'paid'] }
    })
      .populate('fromUser', 'shopName ownerName email phone')
      .sort({ createdAt: -1 });

    res.json(txs);
  } catch (err) {
    next(err);
  }
};

// ---------------------- GET PENDING TRANSACTIONS ----------------------
exports.getPending = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const txs = await Transaction.find({
      $or: [{ fromUser: userId }, { toUser: userId }],
      status: 'pending'
    })
      .populate('fromUser toUser', 'shopName ownerName email phone')
      .sort({ createdAt: -1 });

    res.json(txs);
  } catch (err) {
    next(err);
  }
};

// ---------------------- OPTIONAL: GET ALL TRANSACTIONS ----------------------
exports.getAll = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const userId = req.user._id;

    const txs = await Transaction.find({
      $or: [{ fromUser: userId }, { toUser: userId }]
    })
      .populate('fromUser toUser', 'shopName ownerName email phone')
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json(txs);
  } catch (err) {
    next(err);
  }
};

// ---------------------- CREATE CLAIM ----------------------
exports.createClaim = async (req, res, next) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) {
      return res.status(400).json({ errors: errs.array() });
    }

    const { toUser, amount, items = [], notes } = req.body;
    const fromUser = req.user._id; // current seller

    if (!toUser) {
      return res.status(400).json({ message: 'Buyer (toUser) is required' });
    }

    // Prevent self-claims
    if (fromUser.toString() === toUser.toString()) {
      return res.status(400).json({ message: 'Cannot create claim to yourself' });
    }

    // Attach item names from inventory
    const itemsWithNames = await Promise.all(
      items.map(async (it) => {
        if (it.itemId) {
          const inv = await Inventory.findById(it.itemId);
          return { ...it, itemName: inv ? inv.itemName : undefined };
        }
        return it;
      })
    );

    // Create transaction with "claim" status
    const tx = await Transaction.create({
      fromUser,
      toUser,
      amount,
      items: itemsWithNames,
      notes,
      status: 'claim',
      createdAt: new Date(),
    });

    // Notify the buyer
    await Notification.create({
      userId: toUser,
      message: `New udhaar claim of ₹${amount} has been created by ${req.user.shopName || 'a seller'}.`,
    });

    res.status(201).json({
      message: 'Claim created successfully',
      transaction: tx,
    });
  } catch (err) {
    next(err);
  }
};
// ---------------------- GET ALL CLAIMS ----------------------
exports.getClaims = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const claims = await Transaction.find({
      $or: [{ fromUser: userId }, { toUser: userId }],
      status: 'claim'
    })
      .populate('fromUser toUser', 'shopName ownerName email phone')
      .sort({ createdAt: -1 });

    res.json(claims);
  } catch (err) {
    next(err);
  }
};
// ---------------------- GET PENDING CLAIMS (for buyers) ----------------------
exports.getPendingClaims = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const claims = await Transaction.find({
      toUser: userId,
      status: 'claim'
    })
      .populate('fromUser toUser', 'shopName ownerName email phone')
      .sort({ createdAt: -1 });

    res.json(claims);
  } catch (err) {
    next(err);
  }
};
exports.getAllTransactions = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const txs = await Transaction.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('fromUser toUser', 'shopName ownerName email phone');
    res.json(txs);
  } catch (err) { next(err); }
};