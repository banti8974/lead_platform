const express = require("express");
const router = express.Router();
const {
  createPublicLead,
  getLeads,
  getLeadById,
  updateLeadStatus,
  assignLead,
  deleteLead,
  addNote,
  getNotes,
  getActivity,
} = require("../controllers/leadController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/roleMiddleware");

// POST /api/leads/public  — Public (lead capture form)
router.post("/public", createPublicLead);

// GET /api/leads  — Authenticated (paginated, filterable)
router.get("/", protect, getLeads);

// GET /api/leads/:id  — Authenticated
router.get("/:id", protect, getLeadById);

// PATCH /api/leads/:id/status  — Authenticated
router.patch("/:id/status", protect, updateLeadStatus);

// PATCH /api/leads/:id/assign  — Admin only
router.patch("/:id/assign", protect, adminOnly, assignLead);

// DELETE /api/leads/:id  — Admin only
router.delete("/:id", protect, adminOnly, deleteLead);

// Notes
router.post("/:id/notes", protect, addNote);
router.get("/:id/notes", protect, getNotes);

// Activity trail
router.get("/:id/activity", protect, getActivity);

module.exports = router;
