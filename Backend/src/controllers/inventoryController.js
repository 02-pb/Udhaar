const mongoose = require("mongoose");             // ✅ ADD THIS LINE
const { validationResult } = require("express-validator");
const Inventory = require("../models/Inventory");

// Create new inventory item
exports.createItem = async (req, res, next) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(400).json({ errors: errs.array() });

    const userId = req.user._id;
    const {
      itemName,
      stockQty = 0,
      price = 0,
      costPrice = 0,
      threshold = 0,
      category = "general",
      description = "",
    } = req.body;

    const item = await Inventory.create({
      userId: new mongoose.Types.ObjectId(userId),
      itemName,
      stockQty,
      price,
      costPrice,
      threshold,
      category,
      description,
    });

    res.status(201).json(item);
  } catch (err) {
    console.error("Error creating item:", err);
    next(err);
  }
};

// Edit existing inventory item
exports.editItem = async (req, res, next) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(400).json({ errors: errs.array() });

    const { id } = req.params;
    const userId = req.user._id;
    const item = await Inventory.findOneAndUpdate(
      { _id: id, userId },
      req.body,
      { new: true }
    );
    if (!item) return res.status(404).json({ message: "Item not found" });
    res.json(item);
  } catch (err) {
    next(err);
  }
};

// Delete item
exports.deleteItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    const item = await Inventory.findOneAndDelete({ _id: id, userId });
    if (!item) return res.status(404).json({ message: "Item not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    next(err);
  }
};

// List items
exports.listItems = async (req, res, next) => {
  try {
    const items = await Inventory.find({ userId: req.user._id }).sort({
      createdAt: -1,
    });
    res.json(items);
  } catch (err) {
    next(err);
  }
};

// Get low-stock items
exports.lowStock = async (req, res, next) => {
  try {
    const items = await Inventory.find({
      userId: req.user._id,
      $expr: { $lte: ["$stockQty", "$threshold"] },
    });
    res.json(items);
  } catch (err) {
    next(err);
  }
};
