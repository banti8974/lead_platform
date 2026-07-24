const Lead = require("../models/Lead");
const Activity = require("../models/Activity");
const Note = require("../models/Note");
const { LEAD_STATUSES } = require("../models/Lead");

// POST /api/leads/public  — Public lead capture form
const createPublicLead = async (req, res) => {
  const { name, email, phone, company, message } = req.body;

  if (!name || !email) {
    return res.status(400).json({ message: "Name and email are required" });
  }

  const lead = await Lead.create({ name, email, phone, company, message });

  // Log activity (no user for public submission)
  await Activity.create({
    lead: lead._id,
    performedBy: null,
    action: "Lead submitted via public form",
  });

  res.status(201).json({ message: "Thank you! We'll be in touch soon.", leadId: lead._id });
};

// GET /api/leads  — Authenticated, with pagination and filters
const getLeads = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const filter = {};

  // Filter by status
  if (req.query.status && LEAD_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  // Filter by assignedTo user
  if (req.query.assignedTo) {
    filter.assignedTo = req.query.assignedTo === "unassigned" ? null : req.query.assignedTo;
  }

  // Members only see leads assigned to them
  if (req.user.role === "member") {
    filter.assignedTo = req.user._id;
  }

  // Text search by name, email, or company
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: "i" } },
      { email: { $regex: req.query.search, $options: "i" } },
      { company: { $regex: req.query.search, $options: "i" } },
    ];
  }

  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Lead.countDocuments(filter),
  ]);

  res.json({
    leads,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  });
};

// GET /api/leads/:id  — Authenticated
const getLeadById = async (req, res) => {
  const lead = await Lead.findById(req.params.id).populate("assignedTo", "name email");
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  // Members can only view leads assigned to them
  if (req.user.role === "member" && String(lead.assignedTo?._id) !== String(req.user._id)) {
    return res.status(403).json({ message: "Access denied" });
  }

  res.json(lead);
};

// PATCH /api/leads/:id/status  — Authenticated
const updateLeadStatus = async (req, res) => {
  const { status } = req.body;

  if (!status || !LEAD_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${LEAD_STATUSES.join(", ")}` });
  }

  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  // Members can only update their own leads
  if (req.user.role === "member" && String(lead.assignedTo) !== String(req.user._id)) {
    return res.status(403).json({ message: "Access denied" });
  }

  const oldStatus = lead.status;
  lead.status = status;
  await lead.save();

  // Log activity
  await Activity.create({
    lead: lead._id,
    performedBy: req.user._id,
    action: `Status changed from "${oldStatus}" to "${status}"`,
  });

  res.json(lead);
};

// PATCH /api/leads/:id/assign  — Admin only
const assignLead = async (req, res) => {
  const { userId } = req.body;

  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  const prevAssignee = lead.assignedTo;
  lead.assignedTo = userId || null;
  await lead.save();

  await lead.populate("assignedTo", "name email");

  // Log activity
  const assigneeName = lead.assignedTo ? lead.assignedTo.name : "nobody";
  await Activity.create({
    lead: lead._id,
    performedBy: req.user._id,
    action: `Lead assigned to ${assigneeName}`,
  });

  res.json(lead);
};

// DELETE /api/leads/:id  — Admin only
const deleteLead = async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  // Also delete related notes and activities
  await Promise.all([
    Note.deleteMany({ lead: lead._id }),
    Activity.deleteMany({ lead: lead._id }),
    lead.deleteOne(),
  ]);

  res.json({ message: "Lead deleted successfully" });
};

// POST /api/leads/:id/notes  — Authenticated
const addNote = async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ message: "Note content is required" });

  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  // Members can only add notes to their own leads
  if (req.user.role === "member" && String(lead.assignedTo) !== String(req.user._id)) {
    return res.status(403).json({ message: "Access denied" });
  }

  const note = await Note.create({ lead: lead._id, author: req.user._id, content });
  await note.populate("author", "name email");

  // Log activity
  await Activity.create({
    lead: lead._id,
    performedBy: req.user._id,
    action: `Note added by ${req.user.name}`,
  });

  res.status(201).json(note);
};

// GET /api/leads/:id/notes  — Authenticated
const getNotes = async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  if (req.user.role === "member" && String(lead.assignedTo) !== String(req.user._id)) {
    return res.status(403).json({ message: "Access denied" });
  }

  const notes = await Note.find({ lead: lead._id })
    .populate("author", "name email")
    .sort({ createdAt: -1 });

  res.json(notes);
};

// GET /api/leads/:id/activity  — Authenticated
const getActivity = async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  if (req.user.role === "member" && String(lead.assignedTo) !== String(req.user._id)) {
    return res.status(403).json({ message: "Access denied" });
  }

  const activities = await Activity.find({ lead: lead._id })
    .populate("performedBy", "name email")
    .sort({ createdAt: -1 });

  res.json(activities);
};

module.exports = {
  createPublicLead,
  getLeads,
  getLeadById,
  updateLeadStatus,
  assignLead,
  deleteLead,
  addNote,
  getNotes,
  getActivity,
};
