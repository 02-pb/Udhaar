require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("./models/User");
const Inventory = require("./models/Inventory");
const Transaction = require("./models/Transaction");
const Notification = require("./models/Notification");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("✅ Connected to MongoDB");
  } catch (err) {
    console.error("❌ MongoDB connection failed", err);
    process.exit(1);
  }
};

const seedData = async () => {
  try {
    console.log("🧹 Clearing old data...");
    await User.deleteMany();
    await Inventory.deleteMany();
    await Transaction.deleteMany();
    await Notification.deleteMany();

    // 🔑 Hash a password for mock user
    const hashedPassword = await bcrypt.hash("password123", 10);

    console.log("📥 Creating mock users...");
    const users = await User.insertMany([
      {
        ownerName: "Vaishnavi Khandelwal",
        shopName: "Vaishnavi Kirana Store",
        email: "vaishnavi@example.com",
        phone: "9876543210",
        passwordHash: hashedPassword,
        role: "admin",
      },
      {
        ownerName: "Rajesh Sharma",
        shopName: "Sharma General Store",
        email: "rajesh@example.com",
        phone: "9123456789",
        passwordHash: hashedPassword,
        role: "user",
      },
    ]);

    console.log("📦 Creating mock inventory...");
    const inventory = await Inventory.insertMany([
      {
        name: "Sugar",
        quantity: 50,
        price: 40,
        user: users[0]._id,
      },
      {
        name: "Rice",
        quantity: 30,
        price: 60,
        user: users[0]._id,
      },
    ]);

    console.log("💰 Creating mock transactions...");
    await Transaction.insertMany([
      {
        user: users[1]._id,
        items: [
          { item: inventory[0]._id, quantity: 5 },
          { item: inventory[1]._id, quantity: 2 },
        ],
        totalAmount: 5 * 40 + 2 * 60,
        status: "pending",
      },
    ]);

    console.log("🔔 Creating mock notifications...");
    await Notification.insertMany([
      {
        user: users[0]._id,
        message: "Inventory is running low for Sugar!",
        type: "warning",
      },
    ]);

    console.log("✅ Mock data inserted successfully!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Seeding error:", err);
    process.exit(1);
  }
};

connectDB().then(seedData);
