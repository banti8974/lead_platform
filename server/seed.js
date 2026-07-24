/**
 * Seed script — creates the first admin user and some sample leads.
 * Run once after setting up your .env:
 *   node seed.js
 */

const mongoose = require("mongoose");
const dotenv = require("dotenv");
const User = require("./models/User");
const Lead = require("./models/Lead");
const Activity = require("./models/Activity");

dotenv.config();

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    // Wipe existing data
    await Promise.all([
      User.deleteMany({}),
      Lead.deleteMany({}),
      Activity.deleteMany({}),
    ]);

    // Create admin
    const admin = await User.create({
      name: "Admin User",
      email: "admin@example.com",
      password: "password123",
      role: "admin",
    });

    // Create a member
    const member = await User.create({
      name: "Sales Member",
      email: "member@example.com",
      password: "password123",
      role: "member",
    });

    // Create sample leads
    const leadsData = [
      {
        name: "Alice Johnson",
        email: "alice@techcorp.com",
        phone: "+1 555 100 2000",
        company: "TechCorp",
        message: "Interested in Shopify development services.",
        status: "new",
        assignedTo: member._id,
      },
      {
        name: "Bob Martinez",
        email: "bob@retailco.com",
        phone: "+44 7700 900 123",
        company: "RetailCo UK",
        message: "Looking for a full store rebuild. Budget around £20k.",
        status: "contacted",
        assignedTo: member._id,
      },
      {
        name: "Carol Chen",
        email: "carol@startup.io",
        company: "Startup.io",
        message: "Need performance marketing help for AU market.",
        status: "qualified",
        assignedTo: admin._id,
      },
      {
        name: "David Park",
        email: "david@commerce.com",
        phone: "+1 555 999 8888",
        company: "Commerce Inc",
        status: "converted",
        assignedTo: admin._id,
      },
      {
        name: "Emma Wilson",
        email: "emma@freelance.co",
        message: "Small project, limited budget.",
        status: "lost",
      },
    ];

    const leads = await Lead.insertMany(leadsData);

    // Log initial activities
    const activities = leads.map((lead) => ({
      lead: lead._id,
      performedBy: null,
      action: "Lead submitted via public form",
    }));
    await Activity.insertMany(activities);

    console.log("\n✅ Seed complete!\n");
    console.log("─────────────────────────────────");
    console.log("Admin:  admin@example.com / password123");
    console.log("Member: member@example.com / password123");
    console.log("─────────────────────────────────");
    console.log(`${leads.length} sample leads created\n`);
  } catch (err) {
    console.error("Seed failed:", err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
};

seed();
