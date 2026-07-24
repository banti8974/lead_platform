const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../server");
const User = require("../models/User");
const Lead = require("../models/Lead");

let mongoServer;
let adminToken;
let memberToken;
let adminId;
let memberId;

// Start in-memory MongoDB before all tests
beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // Create admin user directly (bypass route so we can seed)
  const admin = await User.create({
    name: "Admin User",
    email: "admin@test.com",
    password: "password123",
    role: "admin",
  });
  adminId = admin._id;

  const member = await User.create({
    name: "Member User",
    email: "member@test.com",
    password: "password123",
    role: "member",
  });
  memberId = member._id;

  // Login to get tokens
  const adminRes = await request(app)
    .post("/api/auth/login")
    .send({ email: "admin@test.com", password: "password123" });
  adminToken = adminRes.body.token;

  const memberRes = await request(app)
    .post("/api/auth/login")
    .send({ email: "member@test.com", password: "password123" });
  memberToken = memberRes.body.token;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  // Clean leads between tests
  await Lead.deleteMany({});
});

// ─── AUTH TESTS ────────────────────────────────────────────────────────────────

describe("POST /api/auth/login", () => {
  it("returns token on valid credentials", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@test.com", password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("token");
    expect(res.body.user.role).toBe("admin");
  });

  it("returns 401 on invalid password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@test.com", password: "wrongpass" });
    expect(res.status).toBe(401);
  });

  it("returns 401 on unknown email", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ghost@test.com", password: "password123" });
    expect(res.status).toBe(401);
  });
});

describe("POST /api/auth/register", () => {
  it("admin can register a new user", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "New User", email: "new@test.com", password: "password123", role: "member" });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe("new@test.com");
  });

  it("member cannot register users (403)", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ name: "Another", email: "another@test.com", password: "password123" });
    expect(res.status).toBe(403);
  });

  it("unauthenticated request returns 401", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Ghost", email: "ghost2@test.com", password: "password123" });
    expect(res.status).toBe(401);
  });
});

// ─── PUBLIC LEAD FORM ──────────────────────────────────────────────────────────

describe("POST /api/leads/public", () => {
  it("creates a lead without authentication", async () => {
    const res = await request(app)
      .post("/api/leads/public")
      .send({ name: "Jane Doe", email: "jane@example.com", message: "I need help" });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("leadId");
  });

  it("returns 400 when name is missing", async () => {
    const res = await request(app)
      .post("/api/leads/public")
      .send({ email: "jane@example.com" });
    expect(res.status).toBe(400);
  });
});

// ─── LEAD CRUD ─────────────────────────────────────────────────────────────────

describe("GET /api/leads", () => {
  it("returns leads list for admin", async () => {
    await Lead.create({ name: "Test Lead", email: "lead@test.com" });
    const res = await request(app)
      .get("/api/leads")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.leads).toHaveLength(1);
    expect(res.body.pagination).toBeDefined();
  });

  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/leads");
    expect(res.status).toBe(401);
  });

  it("member only sees their assigned leads", async () => {
    // One assigned to member, one unassigned
    await Lead.create({ name: "My Lead", email: "a@test.com", assignedTo: memberId });
    await Lead.create({ name: "Other Lead", email: "b@test.com" });

    const res = await request(app)
      .get("/api/leads")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(res.status).toBe(200);
    expect(res.body.leads).toHaveLength(1);
    expect(res.body.leads[0].name).toBe("My Lead");
  });

  it("supports status filter", async () => {
    await Lead.create({ name: "New Lead", email: "new@t.com", status: "new" });
    await Lead.create({ name: "Won Lead", email: "won@t.com", status: "converted" });

    const res = await request(app)
      .get("/api/leads?status=converted")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.leads).toHaveLength(1);
    expect(res.body.leads[0].status).toBe("converted");
  });

  it("supports pagination", async () => {
    for (let i = 0; i < 15; i++) {
      await Lead.create({ name: `Lead ${i}`, email: `lead${i}@t.com` });
    }
    const res = await request(app)
      .get("/api/leads?page=1&limit=5")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.leads).toHaveLength(5);
    expect(res.body.pagination.totalPages).toBe(3);
  });
});

describe("PATCH /api/leads/:id/status", () => {
  it("admin can change lead status", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com", status: "new" });
    const res = await request(app)
      .patch(`/api/leads/${lead._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "contacted" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("contacted");
  });

  it("rejects invalid status values", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com" });
    const res = await request(app)
      .patch(`/api/leads/${lead._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "invalid_status" });
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/leads/:id/assign", () => {
  it("admin can assign lead to a user", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com" });
    const res = await request(app)
      .patch(`/api/leads/${lead._id}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ userId: memberId });
    expect(res.status).toBe(200);
    expect(res.body.assignedTo._id).toBe(String(memberId));
  });

  it("member cannot assign leads (403)", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com" });
    const res = await request(app)
      .patch(`/api/leads/${lead._id}/assign`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ userId: memberId });
    expect(res.status).toBe(403);
  });
});

describe("DELETE /api/leads/:id", () => {
  it("admin can delete a lead", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com" });
    const res = await request(app)
      .delete(`/api/leads/${lead._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const found = await Lead.findById(lead._id);
    expect(found).toBeNull();
  });

  it("member cannot delete leads (403)", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com", assignedTo: memberId });
    const res = await request(app)
      .delete(`/api/leads/${lead._id}`)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── NOTES ─────────────────────────────────────────────────────────────────────

describe("Notes", () => {
  it("authenticated user can add a note to an assigned lead", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com", assignedTo: memberId });
    const res = await request(app)
      .post(`/api/leads/${lead._id}/notes`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ content: "Called the client, left voicemail" });
    expect(res.status).toBe(201);
    expect(res.body.content).toBe("Called the client, left voicemail");
  });

  it("returns 400 when note content is empty", async () => {
    const lead = await Lead.create({ name: "Lead", email: "l@t.com", assignedTo: memberId });
    const res = await request(app)
      .post(`/api/leads/${lead._id}/notes`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ content: "" });
    expect(res.status).toBe(400);
  });
});

// ─── ACTIVITY ──────────────────────────────────────────────────────────────────

describe("Activity trail", () => {
  it("logs activity on public lead submission", async () => {
    const submitRes = await request(app)
      .post("/api/leads/public")
      .send({ name: "Activity Test", email: "act@test.com" });

    const leadId = submitRes.body.leadId;

    const res = await request(app)
      .get(`/api/leads/${leadId}/activity`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].action).toBe("Lead submitted via public form");
  });
});
