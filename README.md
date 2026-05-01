# Team Hub — Collaborative Workspace App

A full-stack collaborative workspace where teams manage goals, post announcements, and track action items in real time.

## Live Demo

| Service | URL |
|---------|-----|
| Web App | https://team-hub-web.up.railway.app |
| API + Docs | https://team-hub-api.up.railway.app/api/docs |
| Demo login | `demo@teamhub.dev` / `Demo1234!` |

Also seeded: `alice@teamhub.dev`, `bob@teamhub.dev` (same password)

---

## Advanced Features Built

### 1. Optimistic UI
Every CRUD action (create goal, add comment, toggle reaction, move Kanban card) reflects instantly in the UI before the server responds. Each Zustand store implements a `tempId → real ID` swap on success and a full snapshot rollback on error. Pending items show a subtle opacity indicator. See `apps/web/stores/goalStore.js` for the canonical pattern.

### 2. Advanced RBAC
A centralised permission matrix in `packages/shared/src/permissions.js` is shared between the Express middleware and the Next.js `usePermission()` hook. The API uses `rbacMiddleware('permission:name')` on every route. The frontend conditionally renders buttons (pin, delete, invite) based on the current user's workspace role. Roles: `ADMIN` and `MEMBER`.

---

## Tech Stack

| Area | Technology |
|------|-----------|
| Monorepo | Turborepo |
| Frontend | Next.js 14 — App Router, JavaScript |
| Styling | Tailwind CSS + dark mode |
| State | Zustand with optimistic UI |
| Backend | Node.js + Express.js (REST) |
| Database | PostgreSQL + Prisma ORM |
| Auth | JWT — access (15m) + refresh (7d) in httpOnly cookies |
| Real-time | Socket.io — workspace rooms + presence |
| File storage | Cloudinary (avatars) |
| Deployment | Railway — frontend + backend as separate services |
| API Docs | Swagger / OpenAPI at `/api/docs` |
| Drag & Drop | @dnd-kit (Kanban board) |

---

## Local Setup

```bash
# 1. Clone and install
git clone https://github.com/YOUR_USERNAME/team-hub.git
cd team-hub
npm install

# 2. Set up environment variables
cp .env.example apps/api/.env
# Fill in: DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET,
#          CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET

# For frontend (create apps/web/.env.local):
echo "NEXT_PUBLIC_API_URL=http://localhost:4000" > apps/web/.env.local
echo "NEXT_PUBLIC_SOCKET_URL=http://localhost:4000" >> apps/web/.env.local

# 3. Set up database
cd apps/api
npx prisma migrate dev --name init
node prisma/seed.js

# 4. Run both services
cd ../..
npm run dev
```

**Services:**
- Frontend: http://localhost:3000
- Backend: http://localhost:4000
- API Docs: http://localhost:4000/api/docs

---

## Environment Variables

### Backend (`apps/api/.env`)

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Secret for access tokens (min 32 chars) |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (min 32 chars) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `CLIENT_URL` | Frontend URL (for CORS) |
| `PORT` | API port (default 4000) |

### Frontend (`apps/web/.env.local`)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend URL |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.io server URL (same as API) |

---

## Project Structure

```
team-hub/
├── apps/
│   ├── api/                  — Express.js backend
│   │   ├── prisma/           — Schema + seed
│   │   └── src/
│   │       ├── routes/       — auth, workspaces, goals, announcements, items, analytics, notifications
│   │       ├── middleware/   — auth.js, rbac.js, errorHandler.js
│   │       └── lib/          — prisma.js, jwt.js, cloudinary.js, swagger.js
│   └── web/                  — Next.js 14 frontend
│       ├── app/
│       │   ├── (auth)/       — login, register
│       │   └── (dashboard)/  — dashboard, goals, announcements, items, settings, profile
│       ├── components/       — ui/, goals/, announcements/, items/, workspace/, shared/
│       ├── stores/           — Zustand stores with optimistic UI
│       └── hooks/            — usePermission, useSocket
└── packages/
    └── shared/               — RBAC matrix + constants (imported by both apps)
```

---

## API Documentation

Full OpenAPI spec served at `/api/docs` (Swagger UI).

Key endpoints:
```
POST   /api/v1/auth/register
POST   /api/v1/auth/login
GET    /api/v1/workspaces
POST   /api/v1/workspaces
GET    /api/v1/workspaces/:id/goals
POST   /api/v1/workspaces/:id/goals
GET    /api/v1/workspaces/:id/analytics/stats
GET    /api/v1/workspaces/:id/analytics/export  ← CSV download
```

---

## Real-time Events

Socket.io rooms per workspace (`workspace:{id}`). Events:

| Event | Direction | Payload |
|-------|-----------|---------|
| `announcement:new` | Server → Client | `{ announcement }` |
| `reaction:toggle` | Server → Client | `{ announcementId, emoji, userId, action }` |
| `goal:updated` | Server → Client | `{ goal }` |
| `item:updated` | Server → Client | `{ item }` |
| `member:online/offline` | Server → Client | `{ userId }` |
| `notification:new` | Server → Client (personal) | `{ notification }` |

---

## Known Limitations

- **Email notifications** not implemented (Nodemailer deferred due to time constraint)
- **Unit/integration tests** not included (manual QA performed; noted as limitation)
- **Real-time collaborative editing** not selected as advanced feature (Yjs/CRDT complexity vs. 3-day timeline)
- Avatar upload requires Cloudinary credentials in production
- Refresh token path restriction (`/api/v1/auth/refresh`) may need adjustment for some proxy setups

---

## Deployment (Railway)

1. Create a new Railway project
2. Add a PostgreSQL plugin — `DATABASE_URL` is injected automatically
3. Create two services from the same repo:
   - **API service**: Root dir `apps/api`, start command `npm start`, add all backend env vars
   - **Web service**: Root dir `apps/web`, start command `npm start`, add frontend env vars
4. After first deploy: `npx prisma migrate deploy && node prisma/seed.js`

---

*Built for FredoCloud Technical Assessment · Mohammad Wasif Ahad*
