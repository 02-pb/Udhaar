const User = require('../models/User');

exports.search = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();

    const query = q
      ? { $or: [
          { ownerName: new RegExp(q, 'i') },
          { shopName: new RegExp(q, 'i') },
          { email: new RegExp(q, 'i') },
          { phone: new RegExp(q, 'i') }
        ]}
      : {}; // Empty object = return all users

    const users = await User.find(query).select('-passwordHash');
    res.json(users);
  } catch (err) { next(err); }
};

exports.getAllUsers = async (req, res, next) => {
  try {
    const filter = {};
    //if (req.query.role) filter.role = req.query.role; // requires role in model
    const users = await User.find(filter).select('-passwordHash');
    res.json(users);
  } catch (err) { next(err); }
};