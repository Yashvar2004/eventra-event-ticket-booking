# Architecture and design notes

## Layers

- **HTTP layer** (`app.ts`): request parsing, Zod validation, authentication/authorization middleware, HTTP status mapping.
- **Application services** (`services/`): event and booking business rules. They do not depend on Express.
- **Persistence** (`database.ts`): SQLite schema, foreign keys, indexes, and connection setup.
- **Identity** (`auth.ts`): password hashing, credential verification, and signed JWT issuance/verification.

## Consistency and booking safety

Booking and cancellation operations run inside SQLite transactions. A booking validates the event date, user, ticket count, and inventory before recording the booking and decrementing seats. The inventory update also includes a `seats_available >= requested` guard. Cancellation verifies ownership and status, marks the booking cancelled, and restores the exact ticket count in one transaction. This prevents a partial booking/cancellation if any step fails.

## Security choices

- Passwords are stored as bcrypt hashes, never plaintext.
- JWTs expire after 12 hours; protected routes require a bearer token.
- Admin privileges are checked server-side, never trusted from frontend state.
- Registration cannot choose an admin role.
- Production startup requires an explicit `JWT_SECRET`.
- User input is validated with Zod and SQL statements are parameterized.

## TDD coverage map

`booking-rules.test.ts` specifies duplicate event-code handling, ticket count boundaries, inventory invariants, booking price snapshots, event start-time checks, ownership, cancellation idempotency, and seat restoration. `api.test.ts` specifies registration, duplicate-account rejection, invalid credentials, and protected-route behavior.
