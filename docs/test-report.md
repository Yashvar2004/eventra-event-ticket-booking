# Test report

**Execution status:** Not yet executed in this environment.

The test suite has been authored with Vitest and Supertest. The execution environment did not complete `npm install` before the command timeout, so the required third-party packages are not present and a valid pass/fail count cannot be reported yet. No test results have been fabricated.

Run from the repository root after dependencies install successfully:

```bash
npm install
npm test
npm run test:coverage
```

The suite currently includes:

- Event code uniqueness on create and update.
- Event inventory additions and validation.
- Ticket quantity validation and no inventory mutation on rejected bookings.
- Availability checks, past-event rejection, and booking price snapshots.
- Booking ownership, cancellation cutoff, idempotency, and inventory restoration.
- Registration, duplicate account handling, invalid credentials, and protected API access.

Replace this report with the actual Vitest output and coverage summary before submission.
