# Test Plan — Event Ticket Booking System

All development strictly adheres to **Test-Driven Development (Red → Green → Refactor)**. No production code is written before its corresponding failing test exists and is observed failing.

---

## 1. Testing Pyramid & Tools

| Layer | Framework / Tools | Scope | Database / Environment |
| :--- | :--- | :--- | :--- |
| **Backend Unit Tests** | Vitest | Services, Zod schemas, auth/RBAC middleware, error mapper, price/date helpers | Mocked repository interfaces & injected clock (`now`) |
| **Backend Integration Tests** | Vitest + Supertest | Full Express HTTP stack (routes → controllers → services → Prisma → PostgreSQL) | Dedicated PostgreSQL test database (`DATABASE_URL_TEST`), cleaned between tests |
| **Frontend Component & Page Tests** | Vitest + React Testing Library (`@testing-library/user-event`) | Forms, dashboard, filters, booking modal, disabled states, My Bookings, Admin UI | Mocked API module / TanStack Query test wrapper + MemoryRouter |
| **End-to-End (E2E) Tests** | Playwright | Complete user & admin journeys across real browser + API + PostgreSQL | Live full-stack server with seeded test database |

---

## 2. Backend Unit Testing Strategy

- **Target Coverage**: >= 90% statements/branches on `services/`, `validators/`, `middleware/`, and `errors/`.
- **Isolation**:
  - Services accept repository interfaces and a `Clock` (`() => Date`) so time-sensitive rules (past events, cancellation cutoff) are tested deterministically without flaky `setTimeout`.
  - Middleware tested with mock Express `req`, `res`, `next` objects.
  - No network calls or database connections in unit tests (runs in milliseconds).

---

## 3. Backend Integration Testing Strategy

- **Execution**: Runs against a real PostgreSQL instance (via Docker Compose test DB or dedicated `test` schema/database).
- **Isolation**: Before each test (`beforeEach`), truncate `bookings`, `events`, and `users` with `RESTART IDENTITY CASCADE`, then seed fresh users (`USER`, `ADMIN`) as needed.
- **Assertions**:
  - HTTP status code & JSON envelope (`success`, `data`, `error.code`, `error.message`).
  - Database state verification via Prisma after mutations (e.g., confirming `seatsAvailable` did **not** change after failed bookings, or `unitPrice` stayed intact after admin price edits).
- **Concurrency Tests**:
  - Fire parallel `Promise.all` Supertest requests to `POST /api/events/:id/book` and `POST /api/bookings/:id/cancel` to verify PostgreSQL row locking prevents overselling and double seat restoration.

---

## 4. Frontend Testing Strategy

- **Behavior-Driven Queries**: Prefer `getByRole`, `getByLabelText`, `getByText` over implementation details or CSS selectors.
- **User Interactions**: Use `@testing-library/user-event` to simulate typing, form submission, filter selection, modal opening, and button clicks.
- **Verification**:
  - Validation error rendering, loading spinners, empty states, API error banners.
  - Conditional UI states (`Book` button disabled when `seatsAvailable === 0` or `dateTime <= now`; `Cancel` button hidden/disabled for `cancelled` bookings or started events; Admin navigation/routes hidden from regular `USER`).

---

## 5. End-to-End (E2E) Testing Strategy (Playwright)

- **Browser Matrix**: Chromium (primary CI), responsive desktop (`1280x720`) and mobile (`375x812`) checks.
- **Test Isolation**: Reset and seed test DB before E2E suite; generate unique `eventCode` and user emails per spec.
- **Core E2E Journeys**:
  1. Register new user → automatically/subsequently log in → view upcoming events dashboard.
  2. Search and filter events by name, venue, category, date range, and price range.
  3. Book tickets → verify confirmation, reduced `seatsAvailable` on dashboard, and booking listed in **My Bookings** with exact `totalPrice`.
  4. Cancel booking on **My Bookings** → verify status becomes `cancelled`, `Cancel` button disappears, and seats are restored on dashboard.
  5. Attempt to interact with sold-out / past event → verify `Book` button is disabled in UI.
  6. Admin login → create event → edit event details & price → add seats → verify non-admin users' existing bookings preserve historical price → delete unbooked event.

---

## 6. Test Cases Matrix

### 6.1 Authentication (`POST /api/auth/register`, `POST /api/auth/login`)
- **Positive**:
  - Register valid user → `201`, returns user (`role: 'USER'`) + JWT, password hashed with bcrypt in DB (never returned).
  - Register with mixed-case email (`Alice@Example.com`) → normalized to `alice@example.com`.
  - Login with valid credentials → `200`, returns JWT usable on protected routes.
- **Negative**:
  - Duplicate email registration (including different casing) → `409 Conflict`.
  - Missing/invalid email, short password (`< 8` chars), empty name → `400 Bad Request`.
  - Client passes `"role": "ADMIN"` in register body → ignored or rejected; created user never receives `ADMIN`.
  - Login with wrong password or non-existent email → `401 Unauthorized`.

### 6.2 Auth & RBAC Middleware
- **Negative**:
  - Request to any `/api/events*` or `/api/bookings*` without `Authorization` header → `401`.
  - Malformed header (`Token xyz`), expired JWT, or invalid signature → `401`.
  - Regular `USER` calling `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats` → `403 Forbidden`.

### 6.3 Event Management (`POST`, `GET`, `PUT`, `DELETE`, `add-seats`)
- **Positive**:
  - Admin creates event with valid fields → `201`, persisted in DB, `eventCode` normalized.
  - Authenticated user views `GET /api/events` → returns only upcoming events (`dateTime > now`), ordered chronologically; past events excluded.
  - Authenticated user searches `GET /api/events/search` by:
    - `name` partial case-insensitive match
    - `venue` partial case-insensitive match
    - `category`
    - `startDate` & `endDate` range
    - `minPrice` & `maxPrice` range
    - Combined multi-criteria filters
  - Admin updates event details (`PUT /api/events/:id`), including keeping its own `eventCode` unchanged → `200`.
  - Admin adds seats (`POST /api/events/:id/add-seats` `{ "seats": 50 }`) → `200`, `seatsAvailable` increases by `50`.
  - Admin deletes event with no bookings (`DELETE /api/events/:id`) → `200`, removed from DB.
- **Negative & Edge Cases**:
  - Create event with duplicate `eventCode` (including case variant `evt-1` vs `EVT-1`) → `409 Conflict`.
  - Update event to another event's `eventCode` → `409 Conflict`.
  - Create event with `dateTime` in the past, negative `ticketPrice`, or negative/fractional `seatsAvailable` → `400 Bad Request`.
  - `GET /api/events/search` with `minPrice > maxPrice` or `startDate > endDate` → `400 Bad Request`.
  - `add-seats` with `seats <= 0`, fractional `seats` (`2.5`), or on a past event → `400` / `409`, seats unchanged.
  - `DELETE /api/events/:id` when event has existing bookings → `409 Conflict`, event & bookings preserved.
  - `PUT` / `DELETE` / `add-seats` on non-existent UUID → `404 Not Found`; malformed UUID → `400`.

### 6.4 Ticket Booking (`POST /api/events/:id/book`)
- **Positive**:
  - Book `1` ticket or multiple tickets (`<= seatsAvailable`) for upcoming event → `201`, `seatsAvailable` decrements accurately, booking stores `userId`, `eventId`, `tickets`, `unitPrice`, `totalPrice = unitPrice * tickets`, `bookedAt`, `status: 'confirmed'`.
  - Book exact remaining seats (`tickets === seatsAvailable`) → `201`, `seatsAvailable` becomes `0`.
  - Historical price preservation: User books at `$50.00` (2 tickets = `$100.00`); Admin updates event `ticketPrice` to `$80.00`; User's existing booking still shows `unitPrice: 50.00`, `totalPrice: 100.00`, while a new booking uses `$80.00`.
- **Negative & Edge Cases**:
  - `tickets: 0`, `tickets: -3`, `tickets: 1.5`, `tickets: "2"`, or missing `tickets` → `400 Bad Request`, `seatsAvailable` unchanged.
  - `tickets > seatsAvailable` or event has `0` seats → `409 Conflict`, `seatsAvailable` unchanged, no booking row created.
  - Booking an event whose `dateTime` is in the past (or equal to `now`) → `409 Conflict`, `seatsAvailable` unchanged.
  - Booking non-existent event → `404 Not Found`.

### 6.5 Booking Viewing & Cancellation (`GET /api/bookings/me`, `POST /api/bookings/:id/cancel`)
- **Positive**:
  - `GET /api/bookings/me` returns only the logged-in user's bookings (both `confirmed` and `cancelled`) with event summary and historical prices.
  - Owner cancels a `confirmed` booking strictly before `event.dateTime` → `200`, `status` becomes `'cancelled'`, `cancelledAt` populated, and `event.seatsAvailable` increases by `booking.tickets`.
- **Negative & Edge Cases**:
  - User B attempts to cancel User A's booking → `403 Forbidden`, booking remains `confirmed`, seats unchanged.
  - Admin attempts to cancel User A's booking → `403 Forbidden` (strict owner-only rule).
  - User attempts to cancel an already-cancelled booking → `409 Conflict`, seats NOT restored a second time.
  - User attempts to cancel a booking after `event.dateTime` has passed → `409 Conflict`, booking remains `confirmed`, seats unchanged.
  - Cancel non-existent booking ID → `404 Not Found`.

### 6.6 Concurrent Booking & Cancellation Scenarios (Race Conditions)
1. **Last-Seat Contention (2 users, 1 seat left)**:
   - Event has `seatsAvailable = 1`. User A and User B simultaneously send `POST /api/events/:id/book` with `{ "tickets": 1 }`.
   - Expected: Exactly **1** succeeds (`201`), exactly **1** fails (`409 Conflict`), final `seatsAvailable === 0` (never `-1`), and only **1** booking exists in DB.
2. **Oversubscription Burst (10 concurrent requests for 3 tickets each on 10 seats)**:
   - Event has `seatsAvailable = 10`. 10 parallel requests each try to book `3` tickets.
   - Expected: At most **3** succeed (total booked `= 9`, final `seatsAvailable === 1`), remaining **7** fail with `409 Conflict`.
3. **Concurrent Double Cancellation**:
   - Event has `0` seats left; User A holds a `confirmed` booking for `4` tickets and fires 2 parallel `POST /api/bookings/:id/cancel` requests.
   - Expected: Exactly **1** succeeds (`200`), **1** fails (`409 Conflict`), final `seatsAvailable === 4` (never `8`).
