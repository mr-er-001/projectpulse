# ProjectPulse - Student Group Project Accountability & Task Tracker

Project ID: PTUT-PRJ-014  
Category: EdTech, Academic & Student Productivity Tools  
Target Institution: Punjab Tianjin University of Technology (PTUT)

## Overview

ProjectPulse is a transparent, evidence-based platform for managing student group projects. It addresses the free-rider problem by tracking individual contributions through measurable activities, task approvals, evidence submissions, peer evaluations, and teacher reviews.

## Tech Stack

**Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Lucide React, React Router, TanStack Query, React Hook Form, Zod, Recharts, Socket.IO client  
**Backend:** Node.js, Express.js, TypeScript, Prisma ORM, Socket.IO  
**Database:** SQLite for local development (PostgreSQL-ready)  
**Auth:** Server-managed sessions with HTTP-only cookies, Argon2id password hashing, role-based access control, CSRF protection  
**Testing:** Vitest, Supertest

## Roles

- **Admin** - Manage users, departments, courses, semesters, system settings, audit logs
- **Teacher** - Supervise projects, review submissions, evaluate contributions, generate reports
- **Student** - Manage tasks, submit work with evidence, participate in peer evaluations

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- Git

SQLite is used by default, so no database server is required. See [Using PostgreSQL](#using-postgresql) to switch.

### Installation

1. Install dependencies:

```bash
npm install
```

2. Create environment files:

```bash
cp .env.example .env
cp .env.example server/.env
```

3. Create the database, generate the Prisma client, and seed demo data:

```bash
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

4. Start the frontend and backend together:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health check: http://localhost:5000/health

### Default Accounts (from seed)

- **Admin:** admin@projectpulse.edu / Admin@123
- **Teacher:** teacher1@projectpulse.edu / Teacher@123
- **Student:** student1@projectpulse.edu / Student@123

> Change these passwords in production. The seed data is fictional.

### Demo Mode (no backend)

On `/login`, use **Continue as Student / Teacher / Admin** to explore the UI with a seeded in-browser dataset. Demo state is stored in `localStorage` under `projectpulse.demoUser`. Clear it or log out to return to live mode.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run client and server concurrently |
| `npm run build` | Build the client and server for production |
| `npm start` | Start the built server; in production it also serves the built client |
| `npm test` | Run client and server test suites |
| `npm run prisma:generate` | Generate the Prisma client |
| `npm run prisma:push` | Push the schema to the database |
| `npm run prisma:migrate` | Create and apply a development migration |
| `npm run prisma:seed` | Seed roles, demo users, a project and sample tasks (idempotent) |
| `npm run prisma:studio` | Open Prisma Studio |

## Features

- **Authentication & Security** - Secure sessions, role-based access, CSRF protection, rate limiting, password reset flow
- **Project Management** - Groups, invitations, project tracking with status, supervisor assignment
- **Task Management** - Kanban board with drag/drop, assignments, submissions with file evidence, reviews, comments and history
- **Contribution Tracking** - Evidence-based scoring engine with transparent breakdown, automatic recalculation, teacher/leader adjustments
- **Peer Evaluation** - Confidential evaluations influencing the peer component of contributions
- **Real-time Notifications** - Socket.IO updates for assignments, submissions, reviews and comments
- **File Uploads** - Validated evidence uploads with authenticated, path-safe downloads
- **Dashboards & Analytics** - Role-specific dashboards with Recharts
- **Reports & Exports** - Contribution reports and CSV export
- **Audit Logging** - Activity and audit trails for sensitive actions

## Project Structure

```
ProjectPulse/
├── client/     # React frontend
│   └── src/
├── server/     # Express backend
│   ├── prisma/ # Schema, seed, SQLite dev database
│   └── src/
├── storage/    # Uploaded evidence files
├── scripts/    # Utility scripts
└── docker-compose.yml  # Optional PostgreSQL service
```

## Testing

```bash
# Run all tests
npm test

# Frontend unit tests
npm run test --workspace client

# Backend unit + API integration tests
npm run test --workspace server
```

Backend integration tests use the local SQLite database and clean up the users they create. Make sure `npm run prisma:push` has been run first.

## Using PostgreSQL

1. Start PostgreSQL (for example with `docker compose up -d` if Docker is available).
2. In `server/prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
3. Set `DATABASE_URL` in `.env` and `server/.env` to your PostgreSQL connection string.
4. Run `npm run prisma:push` (or `npm run prisma:migrate`) and `npm run prisma:seed`.

Sessions automatically use a PostgreSQL-backed store when `DATABASE_URL` points at PostgreSQL; SQLite development uses an in-memory store.

## Security Notes

- Passwords hashed with Argon2id
- Sessions stored server-side with HTTP-only cookies
- CSRF tokens required for state-changing requests
- File uploads validated by extension and size
- Downloads require project membership and are protected against path traversal
- Role checks on every protected endpoint
- Audit logging for sensitive operations

## License

This project is developed for academic purposes at Punjab Tianjin University of Technology (PTUT).
