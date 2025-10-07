const mongoose = require('mongoose');

// In Inventory.js - update the schema
const inventorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  itemName: { type: String, required: true },
  stockQty: { type: Number, required: true, default: 0 },
  price: { type: Number, required: true, default: 0 },
  costPrice: { type: Number, default: 0 },
  threshold: { type: Number, default: 0 },
  category: { type: String, default: 'general' },
  description: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Inventory', inventorySchema);
