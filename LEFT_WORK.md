# ProjectPulse - Remaining Work

> Updated: 2026-11-03. The documented phases are complete and the app builds, runs and passes its test suites.

## Current status

Everything in the original plan is implemented and verified:

- Frontend builds with `tsc -b && vite build` (demo + live modes).
- Backend compiles with `tsc` and runs on port 5000.
- SQLite dev database is seeded; `npm run prisma:seed` is idempotent.
- Auth, CSRF, sessions, role checks, projects, tasks, submissions, reviews, peer evaluations, contributions, notifications, admin APIs and file downloads work end-to-end.
- Contribution scores recalculate automatically after submissions, reviews and peer evaluations.
- Socket.IO authenticates with the session cookie, joins per-user rooms and pushes live notifications.
- Backend unit/API tests and frontend unit tests pass.

## Verified commands

```bash
npm install
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
npm test
npm run build
npm run dev
```

## Optional future enhancements

- [ ] Playwright end-to-end tests for the main role flows.
- [x] PDF export for reports (CSV and print-to-PDF reports with PTUT academic header).
- [x] Socket.IO project rooms and live task board updates.
- [ ] Deployment hardening (HTTPS, secure proxy, production session store, backups).
- [ ] Email delivery for password resets (currently logged/exposed as a dev token when SMTP is unset).

## Notes

- Local development uses SQLite (`server/prisma/dev.db`). See the README to switch to PostgreSQL.
- Demo mode works without a backend via the login page buttons and `localStorage` key `projectpulse.demoUser`.
- Uploaded evidence is stored under `storage/uploads` and downloaded through the authenticated `/api/files/:attachmentId` endpoint.
