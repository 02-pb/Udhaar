const Transaction = require('../models/Transaction');
const Inventory = require('../models/Inventory');
const mongoose = require('mongoose');

// Helper: parseDate or default
function startOfDay(d) {
  const dt = new Date(d);
  dt.setHours(0,0,0,0);
  return dt;
}
function endOfDay(d) {
  const dt = new Date(d);
  dt.setHours(23,59,59,999);
  return dt;
}

exports.daily = async (req, res, next) => {
  try {
    const userId = mongoose.Types.ObjectId(req.user._id);
    const dateParam = req.query.date ? new Date(req.query.date) : new Date();
    const start = startOfDay(dateParam);
    const end = endOfDay(dateParam);

    // Given (what I gave to others) -> fromUser = me (I sold/gave)
    const givenAgg = await Transaction.aggregate([
      { $match: { fromUser: userId, status: { $in: ['confirmed','paid'] }, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Received (what others gave me) -> toUser = me
    const receivedAgg = await Transaction.aggregate([
      { $match: { toUser: userId, status: { $in: ['confirmed','paid'] }, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    res.json({
      date: start.toISOString().slice(0,10),
      given: givenAgg[0] ? givenAgg[0].total : 0,
      received: receivedAgg[0] ? receivedAgg[0].total : 0
    });
  } catch (err) { next(err); }
};

exports.monthly = async (req, res, next) => {
  try {
    const userId = mongoose.Types.ObjectId(req.user._id);
    const monthParam = req.query.month; // YYYY-MM
    const now = new Date();
    const [y,m] = (monthParam || `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`).split('-');
    const start = new Date(parseInt(y), parseInt(m)-1, 1, 0, 0, 0);
    const end = new Date(parseInt(y), parseInt(m), 0, 23,59,59,999); // last day of month

    const givenAgg = await Transaction.aggregate([
      { $match: { fromUser: userId, status: { $in: ['confirmed','paid'] }, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const receivedAgg = await Transaction.aggregate([
      { $match: { toUser: userId, status: { $in: ['confirmed','paid'] }, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    res.json({
      month: `${y}-${m}`,
      given: givenAgg[0] ? givenAgg[0].total : 0,
      received: receivedAgg[0] ? receivedAgg[0].total : 0
    });
  } catch (err) { next(err); }
};

exports.topCustomers = async (req, res, next) => {
  try {
    const userId = mongoose.Types.ObjectId(req.user._id);
    // Top 5 customers by total amount where I am seller (fromUser)
    const agg = await Transaction.aggregate([
      { $match: { fromUser: userId, status: { $in: ['confirmed','paid'] } } },
      { $group: { _id: '$toUser', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      { $project: { total: 1, user: { shopName:1, ownerName:1, email:1, phone:1 } } }
    ]);
    res.json(agg);
  } catch (err) { next(err); }
};

exports.lowStock = async (req, res, next) => {
  try {
    const items = await Inventory.find({ userId: req.user._id, $expr: { $lte: ['$stockQty', '$threshold'] } }).sort({ stockQty: 1 });
    res.json(items);
  } catch (err) { next(err); }
};
