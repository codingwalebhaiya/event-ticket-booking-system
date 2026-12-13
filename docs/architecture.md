# System Architecture — Event Ticket Booking System

## 1. High-Level System Architecture

The application follows a decoupled **3-tier client–server architecture**:

```text
+-------------------------------------------------------------------+
|                        Frontend SPA (React)                       |
|  TypeScript + Tailwind CSS + React Router + TanStack Query        |
|  Port: 5173 (dev) / 80 or 3000 (Docker Nginx/Preview)             |
+---------------------------------+---------------------------------+
                                  |
                                  | HTTP / JSON + Bearer JWT
                                  v
+-------------------------------------------------------------------+
|                   Backend REST API (Express.js)                   |
|  Node.js + TypeScript + Zod + JWT + bcrypt                        |
|  Layers: Middleware -> Routes -> Controllers -> Services -> Repos |
|  Port: 4000                                                       |
+---------------------------------+---------------------------------+
                                  |
                                  | Prisma ORM (TCP / Connection Pool)
                                  v
+-------------------------------------------------------------------+
|                      PostgreSQL Database                          |
|  ACID Transactions, Row-Level Locking / Atomic Updates            |
|  Port: 5432                                                       |
+-------------------------------------------------------------------+
```

### Containerization (Docker & Docker Compose)
- **`db` service**: PostgreSQL 16 Alpine with persistent named volume and healthcheck (`pg_isready`).
- **`backend` service**: Node.js + TypeScript Express server; waits for `db` healthcheck, runs Prisma migrations, exposes `/api`.
- **`frontend` service**: React SPA built with Vite (dev container or static Nginx bundle proxying `/api` to `backend`).

---

## 2. Backend Architecture & Layer Responsibilities

The backend follows a **layered (clean/hexagonal-inspired) architecture** designed around SOLID principles, strict separation of concerns, and high unit/integration testability via dependency injection.

### Directory Layout (`backend/src/`)

```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/          # Environment validation (Zod), JWT & DB config
│   ├── middleware/      # Auth, RBAC, Zod validation, error handler, request logger
│   ├── routes/          # Express Router definitions & middleware wiring
│   ├── controllers/     # HTTP request parsing & response formatting
│   ├── services/        # Business logic, rules enforcement, orchestration
│   ├── repositories/    # Prisma data-access & transactional operations
│   ├── validators/      # Zod schemas for params, query, and body
│   ├── errors/          # Domain & HTTP AppError class hierarchy
│   ├── utils/           # Password hashing, JWT signing/verifying, clock/helpers
│   ├── app.ts           # Express app factory (without app.listen for Supertest)
│   └── server.ts        # Process bootstrap, DB connect, graceful shutdown
└── tests/
    ├── unit/            # Pure service, validator, middleware unit tests
    └── integration/     # Supertest + real PostgreSQL API & concurrency tests
```

### Layer-by-Layer Responsibilities

#### 1. Middleware (`src/middleware/`)
- **`authenticate`**: Extracts `Authorization: Bearer <token>`, verifies JWT signature and expiry, attaches `{ userId, email, role }` to `req.user`. Throws `UnauthorizedError (401)` if missing or invalid.
- **`authorize(...roles)`**: Checks `req.user.role` against allowed roles (e.g., `authorize('ADMIN')`). Throws `ForbiddenError (403)` on mismatch.
- **`validate(schema)`**: Runs Zod validation against `req.body`, `req.query`, and `req.params`. Replaces parsed inputs with sanitized/coerced values; forwards `ZodError` to the global error handler (`400 Bad Request` with structured field errors).
- **`errorHandler`**: Global Express 4-arg error middleware `(err, req, res, next)`. Converts `AppError`, `ZodError`, and Prisma errors (`P2002`, `P2025`, `P2003`) into consistent JSON error payloads without leaking stack traces in production.

#### 2. Routes (`src/routes/`)
- Thin declarative bindings mapping HTTP verbs and URL paths to middleware chains and controller methods.
- Contain **zero** business logic or database queries.
- Modules:
  - `auth.routes.ts` → `/api/auth/*`
  - `event.routes.ts` → `/api/events/*`
  - `booking.routes.ts` → `/api/bookings/*`

#### 3. Controllers (`src/controllers/`)
- Translate HTTP transport concerns (`req.params`, `req.query`, `req.body`, `req.user`) into typed DTOs passed to Services.
- Set appropriate HTTP status codes (`200`, `201`, `204` or `200` JSON) and return serialized JSON responses.
- Contain **zero** business rules or Prisma calls.

#### 4. Services (`src/services/`)
- Own **all domain and business logic**:
  - `AuthService`: Password hashing (`bcrypt`), credential verification, duplicate email check, JWT issuance.
  - `EventService`: Event creation/updating, unique `eventCode` enforcement, upcoming event queries, search filtering, seat addition validation, deletion checks.
  - `BookingService`: Past-event rejection, whole-number ticket validation, atomic booking orchestration, historical price snapshot calculation (`unitPrice * tickets`), strict booking ownership checks, pre-start cancellation validation, duplicate cancellation prevention, seat restoration.
- Depend on repository interfaces/abstractions rather than raw Express objects, enabling fast isolated unit tests as well as real DB integration tests.

#### 5. Repositories (`src/repositories/`)
- Encapsulate all **Prisma Client** queries and PostgreSQL transactions (`prisma.$transaction`).
- Isolate database-specific constructs (atomic conditional `UPDATE`, `SELECT ... FOR UPDATE`, Prisma error normalization) from services.
- Modules: `UserRepository`, `EventRepository`, `BookingRepository`.

---

## 3. Database Communication & Transaction Strategy

- **ORM**: Prisma ORM connected to PostgreSQL via a singleton `PrismaClient` instance managed in `src/lib/prisma.ts` (with graceful `$disconnect()` on SIGINT/SIGTERM).
- **Precision**: Monetary fields (`ticketPrice`, `unitPrice`, `totalPrice`) use PostgreSQL `NUMERIC(10, 2)` / Prisma `Decimal` to prevent IEEE-754 floating-point rounding defects.
- **Concurrency Control**:
  - **Booking (`POST /api/events/:id/book`)**: Executed inside `prisma.$transaction`. First checks event existence and `dateTime > now`, then performs an atomic conditional decrement (`UPDATE events SET seats_available = seats_available - $1 WHERE id = $2 AND seats_available >= $1 AND date_time > NOW() RETURNING ...`) or row-level lock (`SELECT ... FOR UPDATE`). If 0 rows are updated when the event exists and is in the future, insufficient seats is deterministically detected and rolled back—preventing overselling under concurrent requests.
  - **Cancellation (`POST /api/bookings/:id/cancel`)**: Executed inside `prisma.$transaction`. Atomically transitions `bookings.status` from `CONFIRMED` to `CANCELLED` (checking `status = 'CONFIRMED'` in the `WHERE` clause or `FOR UPDATE` lock) and increments `events.seats_available` in the same transaction so duplicate concurrent cancellations cannot restore seats twice.

---

## 4. Error Handling Strategy

### Custom Error Hierarchy (`src/errors/AppError.ts`)
All operational domain/HTTP errors inherit from `AppError`:

| Error Class | HTTP Status | Error Code | Typical Trigger |
| :--- | :--- | :--- | :--- |
| `BadRequestError` | `400` | `BAD_REQUEST` | Invalid ticket count (`<= 0`, non-integer), invalid filter params |
| `ValidationError` | `400` | `VALIDATION_ERROR` | Zod schema validation failure with field-level details |
| `UnauthorizedError` | `401` | `UNAUTHORIZED` | Missing/expired/invalid JWT, bad login credentials |
| `ForbiddenError` | `403` | `FORBIDDEN` | Non-admin on admin route, cancelling another user's booking |
| `NotFoundError` | `404` | `NOT_FOUND` | Event ID or Booking ID does not exist |
| `ConflictError` | `409` | `CONFLICT` | Duplicate email, duplicate `eventCode`, insufficient seats, past event booking/cancellation, double cancellation, deleting event with bookings |
| `InternalServerError` | `500` | `INTERNAL_SERVER_ERROR` | Unhandled unexpected exceptions |

### Standard Error Response Envelope
Every error response follows a predictable JSON contract:

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "Not enough seats available for this event.",
    "details": [
      {
        "field": "tickets",
        "message": "Requested 5 tickets, but only 2 seats remain."
      }
    ]
  }
}
```

### Prisma Error Translation
- `P2002` (Unique constraint violation, e.g., `users.email` or `events.eventCode`) → mapped to `409 Conflict` with clear field message.
- `P2025` (Record not found) → mapped to `404 Not Found`.

---

## 5. Frontend Architecture (React SPA)

### Directory Layout (`frontend/src/`)

```text
frontend/src/
├── api/             # Typed Axios/Fetch HTTP client + endpoint functions
├── components/
│   ├── common/      # Buttons, Inputs, Modal, Badge, Spinner, Alert
│   ├── layout/      # Navbar, ProtectedRoute, AdminRoute, PageShell
│   ├── events/      # EventCard, EventFilters, BookTicketModal
│   ├── bookings/    # BookingCard, BookingStatusBadge
│   └── admin/       # EventFormModal, AddSeatsModal, DeleteEventConfirm
├── context/         # AuthContext (JWT token, decoded user, login/logout)
├── hooks/           # TanStack Query hooks (useEvents, useSearchEvents, useBookings, mutations)
├── pages/           # LoginPage, RegisterPage, DashboardPage, MyBookingsPage, AdminEventsPage
├── types/           # Shared TypeScript interfaces matching API contract
├── utils/           # Date/currency formatters, validation helpers
├── App.tsx          # React Router route tree + QueryClientProvider + AuthProvider
└── main.tsx
```

### Key Frontend Design Decisions
- **State Separation**:
  - **Server State** (events, search results, user bookings): Managed by **TanStack Query** (`useQuery`, `useMutation`) with targeted cache invalidation (`['events']`, `['events', 'search']`, `['bookings', 'me']`) immediately after booking, cancelling, adding seats, or modifying events.
  - **Client Auth State** (JWT + user profile `{ id, name, email, role }`): Managed by `AuthContext` backed by `localStorage` so sessions survive page reloads and clear cleanly on logout or `401` token expiration.
- **API Client (`src/api/client.ts`)**:
  - Centralized `fetch`-based wrapper (no extra HTTP library required) that injects `Authorization: Bearer <token>`, parses structured API error responses into typed `ApiError` instances, and triggers automatic logout callback on `401 Unauthorized`.
- **Routing (`React Router`)**:
  - Public routes: `/login`, `/register`
  - Protected routes (`ProtectedRoute`): `/` (Upcoming Events Dashboard), `/bookings` (My Bookings)
  - Admin routes (`AdminRoute`): `/admin/events` (Event CRUD & Seat Management)
- **UI & Accessibility**:
  - Styled exclusively with **Tailwind CSS** utility classes for clean responsive design (mobile-first grid cards, clear visual hierarchy for seat availability badges, disabled states for sold-out/past events, accessible labels and ARIA attributes for RTL/Playwright testing).
