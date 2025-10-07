const Transaction = require('../models/Transaction');
const Inventory = require('../models/Inventory');
const User = require('../models/User');

exports.getDashboardData = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get all transactions involving this user
    const transactions = await Transaction.find({
      $or: [{ fromUser: userId }, { toUser: userId }]
    })
      .populate('fromUser', 'shopName ownerName')
      .populate('toUser', 'shopName ownerName')
      .sort({ createdAt: -1 })
      .lean();

    // Fetch missing user names if populate failed
    for (const tx of transactions) {
      if (!tx.fromUser || !tx.fromUser.shopName) {
        const user = await User.findById(tx.fromUser).select('shopName ownerName').lean();
        if (user) tx.fromUser = user;
      }
      if (!tx.toUser || !tx.toUser.shopName) {
        const user = await User.findById(tx.toUser).select('shopName ownerName').lean();
        if (user) tx.toUser = user;
      }
    }

    // Filter today's transactions
    const todayTransactions = transactions.filter(tx => {
      const txDate = new Date(tx.createdAt);
      return txDate >= today && txDate < tomorrow;
    });

    const totalGivenToday = todayTransactions
      .filter(tx => tx.fromUser?._id?.toString() === userId.toString()&& ((tx.status === 'pending')||(tx.status === 'confirmed')))
      .reduce((sum, tx) => sum + tx.amount, 0);

    const totalReceivedToday = todayTransactions
      .filter(tx => tx.toUser?._id?.toString() === userId.toString() && tx.status === 'paid')
      .reduce((sum, tx) => sum + tx.amount, 0);

    const pendingTransactions = transactions.filter(
      tx => tx.status === 'pending' || tx.status === 'confirmed'
    );


    const lowStockItems = await Inventory.find({
      userId: userId,
      stockQty: { $lte: 10 }
    });

    const customerIds = new Set();
    transactions.forEach(tx => {
      if (tx.fromUser?._id?.toString() !== userId.toString()) {
        customerIds.add(tx.fromUser?._id?.toString());
      }
      if (tx.toUser?._id?.toString() !== userId.toString()) {
        customerIds.add(tx.toUser?._id?.toString());
      }
    });
    let totalGiven = 0;   // money you gave (others owe you)
    let totalTaken = 0;   // money you took (you owe others)

    transactions.forEach(tx => {
      const fromId = tx.fromUser?._id?.toString() || tx.fromUser?.toString();
      const toId   = tx.toUser?._id?.toString() || tx.toUser?.toString();

      if (tx.status === 'pending' || tx.status === 'confirmed') {
        if (fromId === userId.toString()) {
          totalGiven += tx.amount;   // you gave udhaar
        } else if (toId === userId.toString()) {
          totalTaken += tx.amount;   // you owe this
        }
      }
    });
    const dashboardData = {
      totalGivenToday,
      totalReceivedToday,
      netBalance: totalGivenToday - totalReceivedToday,
      activeCustomers: customerIds.size,
      transactions: transactions.map(tx => ({
        _id: tx._id,
        amount: tx.amount,
        status: tx.status,
        createdAt: tx.createdAt,
        fromUser: tx.fromUser || null,
        fromUserName: tx.fromUser?.shopName || tx.fromUser?.ownerName || 'Unknown',
        toUser: tx.toUser || null,
        toUserName: tx.toUser?.shopName || tx.toUser?.ownerName || 'Unknown',
        isPaid: tx.status === 'paid',
        dueDate: tx.dueDate || tx.createdAt
      })),
      inventory: lowStockItems.map(item => ({
        _id: item._id,
        itemName: item.itemName,
        stockQty: item.stockQty,
        minStock: item.minStock || 5
      })),
      pendingCount: pendingTransactions.length
    };

    res.json(dashboardData);
  } catch (err) {
    next(err);
  }
};
