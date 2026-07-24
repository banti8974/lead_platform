const User = require("../models/User");

// GET /api/users  — Admin only: list all users
const getUsers = async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json(users);
};

module.exports = { getUsers };
