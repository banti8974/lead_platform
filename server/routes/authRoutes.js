const express = require("express");
const router = express.Router();
const { register, login, getMe } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/roleMiddleware");

// POST /api/auth/login  — Public
router.post("/login", login);

// POST /api/auth/register  — Admin only
router.post("/register", protect, adminOnly, register);

// GET /api/auth/me  — Authenticated
router.get("/me", protect, getMe);

module.exports = router;
