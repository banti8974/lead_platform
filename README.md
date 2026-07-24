# LeadPulse — Lead Management Platform

![CI](https://github.com/YOUR_USERNAME/lead-platform/actions/workflows/ci.yml/badge.svg)

A full-stack lead management application built for the **Digital Heroes Qualification Task** (Role 04 — Full Stack Development).

> **Live credit:** Built for [Digital Heroes Training Task](https://digitalheroesco.com)

---

## Features

- **Public lead capture form** — anyone can submit a lead without logging in
- **JWT authentication** with two roles: `admin` and `member`
- **Role-based access control** enforced on both client and server
- **Lead pipeline** — status tracking (new → contacted → qualified → converted → lost)
- **Lead assignment** — admins assign leads to team members
- **Notes with timestamps** — add timestamped notes to any lead
- **Activity trail** — every action on a lead is logged automatically
- **Paginated, filterable lead list** — search by name/email/company, filter by status
- **REST API** — documented below
- **Test suite** — covering auth rules and core lead flows

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Auth | JWT (jsonwebtoken), bcryptjs |
| Testing | Jest, Supertest, mongodb-memory-server |

---

## Project Structure

```
lead-platform/
├── client/                  # React + Vite frontend
│   └── src/
│       ├── api/             # Axios instance
│       ├── components/      # Navbar, ProtectedRoute, StatusBadge
│       ├── context/         # AuthContext (JWT state)
│       └── pages/           # Login, PublicForm, Dashboard, LeadDetail, AdminUsers
├── server/                  # Node.js + Express backend
│   ├── config/              # MongoDB connection
│   ├── controllers/         # Route logic (auth, lead, user)
│   ├── middleware/           # JWT auth + role guards
│   ├── models/              # User, Lead, Note, Activity
│   ├── routes/              # Express routers
│   └── tests/               # Jest + Supertest test suite
└── docs/
    └── task-b.md            # Task B written deliverables
```

---

## Getting Started

### Prerequisites

- Node.js v18+
- MongoDB (local or [MongoDB Atlas](https://cloud.mongodb.com) free tier)

---

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/lead-platform.git
cd lead-platform
```

---

### 2. Set up the server

```bash
cd server
npm install
```

Create your `.env` file:

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/lead-platform
JWT_SECRET=your_super_secret_key_change_this_in_production
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

Start the server:

```bash
npm run dev      # development (with nodemon)
npm start        # production
```

---

### 3. Set up the client

```bash
cd ../client
npm install
```

Create a `.env` file (optional — the Vite proxy handles `/api` in dev):

```env
VITE_API_URL=/api
```

Start the client:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

### 4. Seed the database

Run the seed script to create an admin, a member, and 5 sample leads:

```bash
cd server
npm run seed
```

Output:
```
✅ Seed complete!
─────────────────────────────────
Admin:  admin@example.com / password123
Member: member@example.com / password123
─────────────────────────────────
5 sample leads created
```

Once logged in as admin, use the **Users** page to create additional team members.

---

### 5. Run tests

```bash
cd server
npm test
```

Tests use `mongodb-memory-server` — no external database required.

---

## API Reference

All authenticated endpoints require:
```
Authorization: Bearer <jwt_token>
```

### Auth

| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Login. Returns `{ token, user }` |
| `POST` | `/api/auth/register` | Admin only | Create a new user |
| `GET` | `/api/auth/me` | Authenticated | Returns current user object |

**Login request:**
```json
POST /api/auth/login
{ "email": "admin@example.com", "password": "password123" }
```

**Login response:**
```json
{
  "token": "eyJhbGci...",
  "user": { "_id": "...", "name": "Admin", "email": "...", "role": "admin" }
}
```

---

### Leads

| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/leads/public` | **Public** | Submit a lead via public form |
| `GET` | `/api/leads` | Authenticated | List leads (paginated, filterable) |
| `GET` | `/api/leads/:id` | Authenticated | Get a single lead |
| `PATCH` | `/api/leads/:id/status` | Authenticated | Update lead status |
| `PATCH` | `/api/leads/:id/assign` | Admin only | Assign lead to a user |
| `DELETE` | `/api/leads/:id` | Admin only | Delete a lead |

**Query parameters for `GET /api/leads`:**

| Param | Type | Description |
|---|---|---|
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 10) |
| `status` | string | Filter by status: `new`, `contacted`, `qualified`, `converted`, `lost` |
| `assignedTo` | ObjectId | Filter by assigned user ID. Use `unassigned` for unassigned leads |
| `search` | string | Search by name, email, or company (case-insensitive) |

**Paginated response shape:**
```json
{
  "leads": [...],
  "pagination": {
    "total": 42,
    "page": 1,
    "limit": 10,
    "totalPages": 5
  }
}
```

**Valid statuses:** `new` → `contacted` → `qualified` → `converted` | `lost`

**Note:** Members only see leads assigned to them. Admins see all leads.

---

### Notes

| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/leads/:id/notes` | Authenticated | Add a note to a lead |
| `GET` | `/api/leads/:id/notes` | Authenticated | Get all notes for a lead |

**Add note request:**
```json
POST /api/leads/:id/notes
{ "content": "Called the client, left a voicemail." }
```

---

### Activity

| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/leads/:id/activity` | Authenticated | Get the full activity trail for a lead |

Activity is logged automatically when: a lead is submitted, status changes, lead is assigned, or a note is added.

---

### Users

| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/users` | Admin only | List all users |

---

## Error Responses

All errors follow this shape:

```json
{ "message": "A human-readable error description" }
```

| Code | Meaning |
|---|---|
| `400` | Bad request — missing or invalid fields |
| `401` | Unauthorized — missing or invalid token |
| `403` | Forbidden — authenticated but insufficient role |
| `404` | Resource not found |
| `409` | Conflict — e.g. email already registered |
| `500` | Internal server error |

---

## Deployment

### Backend — Render (free tier)

1. Push `server/` to GitHub
2. Create a new **Web Service** on [render.com](https://render.com)
3. Set build command: `npm install`
4. Set start command: `npm start`
5. Add environment variables from `.env`

### Frontend — Vercel (free tier)

1. Push `client/` to GitHub
2. Import project on [vercel.com](https://vercel.com)
3. Set `VITE_API_URL` to your Render backend URL (e.g. `https://your-api.onrender.com/api`)
4. Build command: `npm run build`, output directory: `dist`

### Database — MongoDB Atlas (free tier)

1. Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com)
2. Whitelist all IPs (`0.0.0.0/0`) for Render compatibility
3. Copy the connection string into `MONGO_URI`

---

## Test Credentials (after seeding)

| Role | Email | Password |
|---|---|---|
| Admin | admin@example.com | password123 |

Create member accounts via the Users page once logged in as admin.

---

## AI Usage Note

Claude (Anthropic) was used to accelerate scaffolding of boilerplate patterns (Mongoose schema structure, JWT middleware pattern, Tailwind class combinations). All business logic, the data model design, access control rules, test structure, and the Task B written deliverables were authored and reviewed by hand. The prompts were specific and directive — the output was reviewed, adjusted for this project's requirements, and integrated deliberately rather than pasted wholesale.
