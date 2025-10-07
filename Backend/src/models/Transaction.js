// models/Transaction.js
const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' },
  itemName: { type: String },
  qty: { type: Number, required: true, min: 1 }
}, { _id: false });

const transactionSchema = new mongoose.Schema({
  fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // seller
  toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },   // buyer
  amount: { type: Number, required: true },
  items: { type: [itemSchema], default: [] },
  status: { type: String, enum: ['pending', 'confirmed', 'rejected', 'paid','owed', 'claim'], default: 'pending' },
  notes: { type: String, default: '' },
  confirmedAt: { type: Date },
  paidAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Transaction', transactionSchema);
