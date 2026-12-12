# Eventra — Event Ticket Booking System

A full-stack event discovery and ticket booking SPA built as a Test-Driven Development kata. The stack is TypeScript, Express, SQLite, JWT, React, Tailwind CSS, and Vitest/Supertest.

## Features

- Register and log in with bcrypt password hashing and 12-hour JWTs.
- Browse upcoming events and search by event name, venue, category, date range, and ticket-price range.
- Admin-only event creation, updates, deletion, and seat additions through protected REST endpoints.
- Book one or more tickets with transactional inventory updates and a booking-time price snapshot.
- View personal bookings and cancel only your own confirmed bookings before the event starts.
- Responsive React SPA with discovery filters, authentication, booking history, and sold-out/started booking states.

## Technology

- **Backend:** Node.js 20+, TypeScript, Express, Zod, bcryptjs, jsonwebtoken.
- **Database:** SQLite via better-sqlite3. The application uses a persistent `backend/data/events.sqlite` file by default; tests use isolated in-memory databases.
- **Frontend:** React 18, Vite, Tailwind CSS, Lucide icons.
- **Testing:** Vitest, Supertest, V8 coverage.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer

## Setup and run

From the repository root:

```bash
npm install
cp backend/.env.example backend/.env
```

Set a strong random `JWT_SECRET` in `backend/.env` before deploying. Start the API:

```bash
npm run dev:backend
```

Start the SPA in a second terminal:

```bash
npm run dev:frontend
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000`
- SQLite database: `backend/data/events.sqlite` (created automatically)

To use a different API origin, set `VITE_API_URL` in `frontend/.env` (for example `http://localhost:4000/api`).

## Admin access

Public registration always creates a regular user. To grant admin privileges to a locally registered account, execute the following SQL against the local SQLite database using a trusted local SQLite client:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your-admin-email@example.com';
```

Admin authorization is enforced by the API, not by client-side controls. Never expose a database console or grant admin privileges from public registration.

## API overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register |
| POST | `/api/auth/login` | Public | Login |
| GET | `/api/events` | Authenticated | Upcoming events |
| GET | `/api/events/search` | Authenticated | Search/filter events |
| POST | `/api/events` | Admin | Create event |
| PUT | `/api/events/:id` | Admin | Update event |
| DELETE | `/api/events/:id` | Admin | Delete event |
| POST | `/api/events/:id/add-seats` | Admin | Add inventory |
| POST | `/api/events/:id/book` | Authenticated | Book tickets |
| GET | `/api/bookings/me` | Authenticated | Current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel booking |

All protected endpoints require `Authorization: Bearer <token>`. Event creation/update payload fields are `code`, `name`, `venue`, `category`, `startsAt` (ISO 8601), `ticketPrice`, and `seatsAvailable`. Booking accepts `{ "tickets": 2 }`; seat addition accepts `{ "seats": 50 }`.

## Tests and coverage

```bash
npm test
npm run test:coverage
```

Tests are intentionally organized around business behavior and API contracts. The first commit contains the initial failing business-rule specifications; later commits add the implementation. See [docs/test-report.md](docs/test-report.md) for the current execution status. The report must be updated with actual Vitest output before submission.

## Architecture

See [docs/architecture.md](docs/architecture.md) for layering, transaction guarantees, security decisions, and the TDD coverage map.

## Screenshots

Final UI screenshots must be captured and added to `docs/screenshots/` after running the frontend locally.

## My AI Usage

I used **ChatGPT** as an AI pair-programming assistant to interpret the assignment, break requirements into implementation tasks, identify edge cases, draft the initial test specifications, and scaffold parts of the backend and frontend. I reviewed and adapted the generated code, made the architecture and implementation decisions, and am responsible for validating the result with tests and manual execution.

AI accelerated requirement decomposition and helped surface edge cases such as concurrent inventory changes, booking price snapshots, cancellation ownership, and duplicate cancellation. It does not replace engineering verification: generated code must compile, tests must pass, and security-sensitive behavior must be reviewed. AI-assisted commits include a `Co-authored-by` trailer as requested.

## AI conversation history

Complete, unedited AI session exports are required in `prompts/`. The current ChatGPT session must be exported in its original format and placed there; see [prompts/README.md](prompts/README.md). Do not submit a summary in place of the original export. Add every additional assessment-related AI session export to that folder.

## Development history

The repository is fresh for this assessment. Commit history is used to demonstrate the Red–Green–Refactor process; see `git log --oneline`.
