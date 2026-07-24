# Task B — Inherit and Improve

> Role 04 / Full Stack Development — Digital Heroes Qualification Task

---

## a) Assessment: What I'd Fix, In What Order, and the Risk of Leaving Each Issue

### Codebase handed over
- No tests
- Business logic inside route handlers
- Direct database calls from the frontend (likely via REST calls that bypass auth, or using the DB SDK in the browser)
- Secrets committed to the repository

### Priority fix list

| Priority | Issue | Risk of leaving it | Effort |
|---|---|---|---|
| 1 | **Secrets in repo** | Credentials are exposed to anyone with repo access (current or historical). Attackers can scrape GitHub for leaked keys. | Low — rotate keys, add `.gitignore`, use env vars |
| 2 | **No auth enforcement on DB calls from frontend** | Any user can read/write any data. Complete data breach possible. | Medium — introduce server-side API layer |
| 3 | **Business logic in route handlers** | Impossible to test, impossible to reuse. One bug fix requires touching the route file, which also contains unrelated concerns. | Medium — extract into service/controller files |
| 4 | **No tests** | Every deploy is a manual gamble. Regressions are found by users, not developers. | High — but can be added incrementally |

---

## b) Phased Migration Plan (No Big-Bang Rewrite)

### Week 1 — Stop the bleeding
- Rotate all leaked credentials immediately.
- Add `.env` and `.gitignore`, move all secrets to environment variables.
- BFG Repo Cleaner to scrub secrets from Git history.
- Add a basic health check endpoint so we can monitor uptime.

**Why first:** Security vulnerabilities with live customer data cannot wait. Everything else is secondary.

### Month 1 — Structural safety
- Introduce an Express middleware layer that all DB writes must go through — no direct DB access from the client.
- Add JWT authentication and role checks to every route that modifies data.
- Extract business logic from route handlers into controller functions.
- Write integration tests for the two highest-risk flows (auth and data write paths).
- Add ESLint and a `.editorconfig` so new code at least follows a consistent style.

**Why this order:** The auth layer protects the data. Controllers make the logic testable. Tests prevent the next regression.

### Quarter 1 — Foundation for growth
- Full test suite covering all API routes (auth rules, core business flows, error paths).
- Introduce a service layer for reusable business logic (e.g., `leadService.js` handles all lead mutations).
- Add structured error handling and a global error middleware.
- Set up a CI pipeline (GitHub Actions) that runs tests on every push.
- Document all API endpoints in the README.

---

## c) Refactor Demonstration — Before and After

### Before: Business logic inside a route handler

```javascript
// routes/leads.js — the bad version
router.post("/leads", async (req, res) => {
  try {
    // Validation mixed with DB call mixed with business logic
    if (!req.body.email) {
      return res.status(400).json({ error: "Email required" });
    }

    // Direct DB call inside the route
    const db = require("../db");
    const existing = await db.collection("leads").findOne({ email: req.body.email });
    if (existing) {
      return res.status(409).json({ error: "Already exists" });
    }

    const lead = await db.collection("leads").insertOne({
      email: req.body.email,
      name: req.body.name,
      status: "new",
      createdAt: new Date(),
    });

    // Sending an email notification also in here somehow
    require("../mailer").sendWelcome(req.body.email);

    res.status(201).json(lead);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
```

**Problems:** Validation, DB access, email sending, and response formatting are all in one place. This cannot be unit-tested without a running database and a mailer. Adding a second endpoint that creates leads (e.g., a public form) requires copy-pasting this block.

---

### After: Separated concerns

```javascript
// controllers/leadController.js
const Lead = require("../models/Lead");

const createLead = async (req, res) => {
  const { name, email } = req.body;

  if (!email) {
    return res.status(400).json({ message: "Email is required" });
  }

  const existing = await Lead.findOne({ email });
  if (existing) {
    return res.status(409).json({ message: "A lead with this email already exists" });
  }

  const lead = await Lead.create({ name, email, status: "new" });

  // Decouple side-effects: emit an event or call a service
  await notificationService.leadCreated(lead);

  res.status(201).json(lead);
};

module.exports = { createLead };
```

```javascript
// routes/leads.js — clean
const { createLead } = require("../controllers/leadController");
const { protect } = require("../middleware/authMiddleware");

router.post("/", protect, createLead);
router.post("/public", createLead); // reuses the same controller
```

**What improved:**
- The controller can be unit-tested by mocking `Lead` and `notificationService` — no HTTP server required.
- The route file is now a thin routing table, not a logic dump.
- The same `createLead` function serves both the authenticated and public endpoints without duplication.
- Error messages are consistent and descriptive.

---

## d) Engineering Standards — and How to Get a Resistant Team to Adopt Them

### Standards I'd introduce

**Code organisation**
- One file per concern: routes are routing only, controllers hold request/response logic, models define schema, services hold reusable business logic.
- No direct DB calls outside of model or service files.

**Error handling**
- All async route handlers wrapped in try/catch.
- A global error middleware in `server.js` as the catch-all.
- Consistent error shape: `{ message: "...", code: "..." }`.

**Security**
- Secrets only in `.env`, never committed.
- All state-changing routes require authentication.
- Input validation on every public-facing endpoint.

**Testing**
- New features ship with tests. Bug fixes ship with a test that would have caught the bug.
- Test coverage target: 70% on controllers and middleware.

**CI**
- Tests run on every push. Merges to `main` are blocked if tests fail.

---

### How to get a resistant team to actually adopt this

**Don't announce it as a policy. Demonstrate it as a habit.**

The fastest way to lose a team is to arrive with a standards document and a mandate. Engineers who have shipped without tests for two years don't suddenly believe in them because a new hire says so.

Instead:
1. **Fix one thing visibly.** Refactor one messy route handler, write a test for it, and show the before and after in a team channel. Make the benefit concrete, not theoretical.
2. **Add standards to new code first.** Don't rewrite existing code all at once. Every new file written follows the standard. Existing files get refactored when they're touched for other reasons.
3. **Make the right way the easy way.** Add a controller template file so creating a new controller is copy-paste. Add a test template. Reduce friction.
4. **Run a short retro after the first production bug that tests would have caught.** Let the team reach the conclusion themselves. They will.
5. **Be consistent yourself.** If you set a standard and then skip it under deadline pressure, the team will note that and apply the same logic to their own work.

The goal is a team that follows the standards because they've seen them work, not because they were told to.
