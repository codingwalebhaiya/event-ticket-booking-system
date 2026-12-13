# Requirements Analysis — Event Ticket Booking System

> **Source of Truth**: [Event Ticket Booking System Incubyte Assessment.pdf](./Event%20Ticket%20Booking%20System%20Incubyte%20Assessment.pdf)

---

## 1. Project Overview & Objective

Build a production-quality, full-stack **Event Ticket Booking System** following strict Test-Driven Development (TDD: Red → Green → Refactor), clean coding practices (SOLID), transparent AI usage tracking, and disciplined Git version control.

### Mandated Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js, TypeScript, Express.js, PostgreSQL, Prisma ORM, Zod, JWT (`jsonwebtoken`), `bcrypt` |
| **Backend Testing** | Vitest, Supertest |
| **Frontend** | React, TypeScript, HTML5, CSS3, Tailwind CSS, React Router, TanStack Query |
| **Frontend Testing** | Vitest, React Testing Library |
| **E2E Testing** | Playwright |
| **Infrastructure & VCS** | Docker, Docker Compose, Git, GitHub |

---

## 2. Functional Requirements

### 2.1 Authentication (`FR-AUTH`)
- **FR-AUTH-01**: Users must be able to register a new account via `POST /api/auth/register`.
- **FR-AUTH-02**: Users must be able to log in via `POST /api/auth/login` and receive a JWT access token.
- **FR-AUTH-03**: Protected API endpoints must verify a valid JWT before allowing access.
- **FR-AUTH-04**: Passwords must be hashed securely using `bcrypt` before persistence and never returned in API responses.

### 2.2 Event Management & Discovery (`FR-EVT`)
Each event must contain:
- Unique ID (`id`)
- Event code (`eventCode`)
- Name (`name`)
- Venue (`venue`)
- Category (`category`, e.g., `concert`, `conference`, `sports`, `theatre`)
- Date and time (`dateTime`)
- Ticket price (`ticketPrice`)
- Number of seats available (`seatsAvailable`)

Endpoints & capabilities:
- **FR-EVT-01**: Add a new event via `POST /api/events` (Admin only).
- **FR-EVT-02**: View a list of all upcoming events via `GET /api/events` (Protected).
- **FR-EVT-03**: Search/filter events via `GET /api/events/search` (Protected) by:
  - `name`
  - `venue`
  - `category`
  - `date range` (`startDate`, `endDate`)
  - `price range` (`minPrice`, `maxPrice`)
- **FR-EVT-04**: Update an event's details via `PUT /api/events/:id` (Admin only).
- **FR-EVT-05**: Delete an event via `DELETE /api/events/:id` (Admin only).
- **FR-EVT-06**: Add seats to an existing event via `POST /api/events/:id/add-seats` with body e.g. `{ "seats": 50 }` (Admin only).

### 2.3 Ticket Booking & Cancellation (`FR-BKG`)
- **FR-BKG-01**: Authenticated users can book tickets for an event via `POST /api/events/:id/book` with body `{ "tickets": <number> }`, decreasing `seatsAvailable` by that exact amount.
- **FR-BKG-02**: Authenticated users can view their own bookings via `GET /api/bookings/me`.
- **FR-BKG-03**: Authenticated users can cancel a booking via `POST /api/bookings/:id/cancel` (only the user who made the booking).

---

## 3. Business Rules (`BR`)

All business rules **must** be enforced on the backend (and backed by database constraints/transactions where applicable), never relying solely on frontend validation.

- **BR-01 — Unique Event Code**:
  - No two events may share an `eventCode`.
  - Creating or updating an event with an `eventCode` that already belongs to another event must be rejected with a clear error (`409 Conflict`).
- **BR-02 — Valid Ticket Quantity**:
  - The number of tickets requested must be a whole number (integer) of at least `1`.
  - The number of tickets must not exceed `seatsAvailable`.
  - Invalid requests (non-integer, `<= 0`, missing, or `> seatsAvailable`) must be rejected with a clear error (`400 Bad Request` or `409 Conflict`), and `seatsAvailable` must remain unchanged.
- **BR-03 — Prevent Overselling (Concurrency Safety)**:
  - Concurrent booking requests for the last remaining seats must never result in `seatsAvailable < 0` or total confirmed tickets exceeding capacity.
  - Seat decrement and booking creation must occur atomically inside a database transaction.
- **BR-04 — No Booking of Past Events**:
  - An event whose `dateTime` has already passed (`dateTime <= now`) cannot be booked.
- **BR-05 — Booking Record & Historical Ticket Price**:
  - Every successful booking must persist:
    - Reference to the booking user (`userId`)
    - Reference to the event (`eventId`)
    - Number of tickets (`tickets`)
    - Ticket price at the time of booking (`unitPrice`) and total price (`totalPrice = unitPrice * tickets`)
    - Date and time of booking (`bookedAt`)
    - Status (`confirmed` or `cancelled`)
  - Subsequent admin edits to an event's `ticketPrice` must **not** retroactively alter `unitPrice` or `totalPrice` of existing bookings.
- **BR-06 — Strict Booking Ownership**:
  - `GET /api/bookings/me` returns only bookings belonging to the authenticated user.
  - `POST /api/bookings/:id/cancel` may only be executed by the user who created that booking (`booking.userId === currentUser.id`). Even Admins cannot cancel another user's booking via this endpoint (`403 Forbidden`).
- **BR-07 — Cancellation Timing Restriction**:
  - A booking can only be cancelled strictly before the event starts (`now < event.dateTime`). Attempting to cancel after the event has started or ended must be rejected (`400 Bad Request` / `409 Conflict`).
- **BR-08 — Seat Restoration on Cancellation**:
  - Cancelling a confirmed booking marks its status as `cancelled` (and records `cancelledAt`) and atomically increments the event's `seatsAvailable` by `booking.tickets`.
- **BR-09 — Prevent Duplicate Cancellations**:
  - A booking that is already `cancelled` cannot be cancelled again. Duplicate cancellation attempts must be rejected with a clear error (`409 Conflict`) without modifying `seatsAvailable`.
- **BR-10 — Admin-Only Event Management**:
  - Creating events, updating events, deleting events, and adding seats are restricted exclusively to users with the `ADMIN` role. Non-admin users must receive `403 Forbidden`.

---

## 4. Authentication & Authorization Requirements (`SEC`)

- **SEC-01**: Publicly accessible endpoints without a token: `POST /api/auth/register`, `POST /api/auth/login` (plus infrastructure health check if added).
- **SEC-02**: Protected endpoints requiring valid JWT (`Authorization: Bearer <token>`):
  - All `/api/events*` endpoints
  - All `/api/bookings*` endpoints
  - Missing, malformed, expired, or tampered JWTs must return `401 Unauthorized`.
- **SEC-03**: Role-Based Access Control (RBAC):
  - Roles: `USER` (default on registration) and `ADMIN`.
  - Public registration (`POST /api/auth/register`) must always create a `USER` account and ignore/reject any client-supplied role escalation.
  - Admin endpoints (`POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`) require `role === 'ADMIN'`; otherwise return `403 Forbidden`.
- **SEC-04**: Resource Ownership Authorization:
  - `POST /api/bookings/:id/cancel` enforces `booking.userId === req.user.id`; otherwise return `403 Forbidden`.
- **SEC-05**: Secure credential & secret handling:
  - Passwords hashed with `bcrypt` (cost factor >= 10).
  - JWT signed with secret from environment variables (`JWT_SECRET`).

---

## 5. Frontend Requirements (`FR-FE`)

Build a visually appealing, responsive, modern Single-Page Application (SPA) using HTML5, CSS3, Tailwind CSS, and React (with TypeScript, React Router, TanStack Query):

- **FR-FE-01 — Authentication UI**:
  - User registration form (name, email, password, validation feedback, error display).
  - User login form (email, password, JWT session persistence, logout action).
- **FR-FE-02 — Upcoming Events Dashboard / Homepage**:
  - Displays all upcoming events showing key details (`eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `seatsAvailable`).
- **FR-FE-03 — Event Search & Filtering**:
  - Controls to search and filter events by `name`, `venue`, `category`, `date range`, and `price range`.
  - Support clearing/resetting filters.
- **FR-FE-04 — Ticket Booking Flow**:
  - Each event displays a **"Book"** button and allows the user to choose the number of tickets (`>= 1` and `<= seatsAvailable`).
  - The **"Book"** button must be **disabled** if the event is sold out (`seatsAvailable === 0`) or has already started (`dateTime <= now`).
  - Displays clear confirmation or error feedback and refreshes available seats immediately after booking.
- **FR-FE-05 — My Bookings Page**:
  - Lists the logged-in user's bookings (event info, tickets, unit/total price, booking timestamp, status `confirmed` / `cancelled`).
  - Displays a **"Cancel"** button only on bookings that can still be cancelled (`status === 'confirmed'` and event has not started).
  - Cancelling updates the booking status and refreshes event seat availability.
- **FR-FE-06 — Admin Event Management UI**:
  - Visible/accessible only to logged-in `ADMIN` users (route guard + conditional navigation).
  - Forms/UI to:
    - Add a new event
    - Update an existing event
    - Delete an event (with confirmation)
    - Add seats to an event
- **FR-FE-07 — UX & Responsiveness**:
  - Responsive layout across mobile, tablet, and desktop viewports.
  - Loading states, empty states, form validation messages, and accessible interactive elements.

---

## 6. Testing Requirements (`TR`)

- **TR-01 — Strict TDD Workflow**:
  - Tests must be written **before** implementation code in every phase (`Red → Green → Refactor`).
  - Git commit history must visibly demonstrate Red (failing tests) → Green (minimal passing implementation) → Refactor commits, especially for backend logic.
- **TR-02 — Backend Testing (Vitest + Supertest)**:
  - Unit tests for domain/business rules, services, validation schemas, and utilities.
  - Integration tests against a real PostgreSQL test database (via Prisma) covering every API endpoint, auth/RBAC rules, error statuses, transactions, and concurrent booking race conditions.
  - High meaningful test coverage across services, controllers, and middleware.
- **TR-03 — Frontend Testing (Vitest + React Testing Library)**:
  - Component and page tests covering registration/login forms, event dashboard, search/filters, booking flow (including disabled button states), My Bookings cancellation UI, and Admin UI.
- **TR-04 — End-to-End Testing (Playwright)**:
  - Full-stack browser flows against live backend + frontend + PostgreSQL covering auth, event discovery/search, booking, cancellation, sold-out/past-event states, and admin management.
- **TR-05 — Test Report Deliverable**:
  - Generate and include a test report summarizing test suite execution and results.

---

## 7. Process, AI Policy & Submission Requirements (`SUB`)

- **SUB-01 — Git Repository Hygiene**:
  - Fresh repository started after receiving the assessment (no reused prior kata repositories).
  - Frequent, small, descriptive commits narrating the development journey (Conventional Commits).
- **SUB-02 — AI Co-Authorship**:
  - Every AI-assisted commit must include two blank lines followed by the co-author trailer:
    ```text
    Co-authored-by: <AI Tool Name> <AI@users.noreply.github.com>
    ```
- **SUB-03 — `README.md` Documentation**:
  - Clear project explanation.
  - Detailed local setup and run instructions (database, backend, frontend, tests, Docker).
  - Screenshots of the final application in action.
  - Mandatory **"My AI Usage"** section detailing tools used, how they were used, and reflection on workflow impact.
- **SUB-04 — `prompts/` Directory**:
  - Store complete, unedited, unsummarized AI chat histories for every session used on the assessment in `prompts/` at the repository root (redacting only credentials, PII, or local file paths if needed).
- **SUB-05 — Submission Format**:
  - Public GitHub repository link OR verified Git bundle (`git bundle create <your-full-name>.bundle --all` and `git bundle verify <your-full-name>.bundle`).
  - Optional: Deployed live application link.

---

## 8. Identified Ambiguities & Proposed Resolutions

The following items are not fully specified in the PDF and require alignment before implementation:

1. **Public vs. Protected Event Browsing (`GET /api/events`, `GET /api/events/search`)**:
   - *PDF Text*: Both endpoints are listed under `Events (Protected):`, while Frontend specifies "A dashboard or homepage to display all upcoming events."
   - *Resolution*: Follow the PDF API specification strictly by requiring JWT authentication on `GET /api/events` and `GET /api/events/search`. On the frontend, unauthenticated visitors see a clean welcome/login screen (or are redirected to `/login`) and immediately reach the Upcoming Events dashboard upon login/registration. *(Easy to make public later if desired, but keeping protected matches the PDF verbatim.)*
2. **Admin Account Provisioning**:
   - *PDF Text*: Mentions Admin-only endpoints, without defining how an Admin user is created.
   - *Resolution*: Provide a deterministic database seed script (`prisma/seed.ts`) reading admin credentials from environment variables (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`) so evaluators and E2E tests can reliably log in as Admin without exposing privilege escalation in `POST /api/auth/register`.
3. **Deleting an Event with Existing Bookings (`DELETE /api/events/:id`)**:
   - *PDF Text*: Does not specify whether deleting an event with bookings is blocked, cascades, or soft-deletes.
   - *Resolution*: Reject deletion (`409 Conflict`) if the event has any **confirmed** bookings (to protect user tickets and historical records). If an event has no confirmed bookings (or only cancelled bookings — or zero bookings), allow deletion cleanly (or use `ON DELETE RESTRICT` for bookings and return a clear error). *(Recommended: reject `DELETE` when any bookings exist—or specifically confirmed bookings—with clear message; needs confirmation if soft-delete is preferred.)*
4. **Updating Events (`PUT /api/events/:id`) Scope**:
   - *PDF Text*: "Update an event's details (Admin only)".
   - *Resolution*: Allow updating `eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`, and optionally `seatsAvailable` (must remain integer `>= 0`). Validate `eventCode` uniqueness excluding the target event ID. Reject updating an event if `dateTime` is invalid or `ticketPrice < 0`.
5. **Single Event Endpoint (`GET /api/events/:id`)**:
   - *PDF Text*: Not explicitly listed in the 11 endpoints.
   - *Resolution*: Add `GET /api/events/:id` (Protected) as a standard REST convenience endpoint for direct deep-linking/edit forms, OR rely on list/search cache; adding `GET /api/events/:id` is clean and non-breaking, and we should confirm if it's welcome.
6. **Add Seats Validation (`POST /api/events/:id/add-seats`)**:
   - *PDF Text*: Example `{ "seats": 50 }`.
   - *Resolution*: Require `seats` to be a whole number `>= 1`. Reject adding seats to a past event (`dateTime <= now`) or with `seats <= 0` / non-integer.
7. **Event Code Normalization & Price Precision**:
   - *Resolution*: Trim and normalize `eventCode` comparison case-insensitively (store trimmed uppercase or enforce case-insensitive unique index in PostgreSQL) so `EVT-01` and `evt-01` cannot collide. Store `ticketPrice`, `unitPrice`, and `totalPrice` as `NUMERIC(10, 2)` (Prisma `Decimal`) with `ticketPrice >= 0` to eliminate floating-point arithmetic errors.
8. **Search Behavior for Past Events (`GET /api/events/search`)**:
   - *Resolution*: `GET /api/events` returns only upcoming events (`dateTime > now`), ordered by `dateTime ASC`. `GET /api/events/search` filters upcoming events by default unless explicit `startDate` / `endDate` query parameters are supplied (or always filters upcoming events unless `includePast=true` — let's default to upcoming events when no past date range is specified so users don't accidentally search expired events, while supporting explicit date range queries).
