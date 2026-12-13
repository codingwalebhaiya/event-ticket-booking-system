# Development Roadmap — Event Ticket Booking System

Every implementation phase strictly follows the **Red → Green → Refactor** TDD cycle and maintains a clean Conventional Commits history with the required AI co-author trailer:

```text
<type>(<scope>): <description>

<optional body>

Co-authored-by: Antigravity <AI@users.noreply.github.com>
```

---

## Phase Overview

| Phase | Title | Focus |
| :--- | :--- | :--- |
| **Phase 0** | Requirements Analysis & Architecture *(Current)* | Planning & architecture docs (`docs/`) |
| **Phase 1** | Repository, Docker, Tooling & DB Schema | Git init, Docker Compose (Postgres), Backend/Frontend project setup, Prisma schema & migrations |
| **Phase 2** | Backend Core Foundation & Authentication | Error handling, Zod middleware, JWT/bcrypt utils, `POST /api/auth/register`, `POST /api/auth/login` |
| **Phase 3** | Backend Event Management & Search | Auth/RBAC middleware, `POST/GET/PUT/DELETE /api/events`, `GET /api/events/search`, `add-seats` |
| **Phase 4** | Backend Ticket Booking, Cancellation & Concurrency | `POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`, race-condition tests |
| **Phase 5** | Frontend Foundation & Auth Pages | React + Tailwind + Router + TanStack Query setup, `AuthContext`, Login & Register pages |
| **Phase 6** | Frontend Events Dashboard, Search & Booking Flow | Upcoming events dashboard, search/filter bar, ticket booking modal & disabled states |
| **Phase 7** | Frontend My Bookings & Admin Event Management | My Bookings + Cancel flow, Admin CRUD + Add Seats UI |
| **Phase 8** | End-to-End Testing, Docker Full-Stack & Deliverables | Playwright E2E suite, test reports, README + screenshots + "My AI Usage", `prompts/`, Git bundle |

---

## Phase 1 — Repository, Docker, Tooling & Database Schema

- **Prerequisites**: Phase 0 docs approved.
- **Exact Scope**:
  - Initialize fresh Git repository, `.gitignore`, root `docker-compose.yml` (PostgreSQL dev + test databases), `.env.example`.
  - Initialize `backend/` (`package.json`, `tsconfig.json`, Express, Prisma, Zod, Vitest, Supertest).
  - Create `prisma/schema.prisma` (`User`, `Event`, `Booking`, enums `Role`, `BookingStatus`), initial migration + SQL `CHECK` constraints, and `prisma/seed.ts` (Admin seed + sample upcoming events).
  - Initialize `frontend/` (`package.json`, `tsconfig.json`, Vite, React, Tailwind CSS, React Router, TanStack Query, Vitest, React Testing Library).
  - Add `GET /api/health` smoke endpoint and DB test helper (truncate/reset).
- **Test Requirements**:
  - **Red**: Write DB connectivity & `/api/health` Supertest test before creating `app.ts`.
  - **Green**: Implement minimal `app.ts` and health route; verify Postgres migrations & seed apply cleanly.
  - **Refactor**: Clean config loader (`env.ts` with Zod) and Prisma lifecycle helper.
- **Acceptance Criteria**:
  - `docker compose up -d` starts PostgreSQL cleanly.
  - Prisma migrations and `CHECK` constraints apply without errors.
  - `GET /api/health` test passes against real Postgres.
- **Expected Git Commits**:
  - `docs: add phase 0 architecture and planning documents`
  - `chore: initialize repository, docker-compose, and project workspaces`
  - `feat(db): define prisma schema, constraints, and seed script`
  - `test(backend): add health endpoint integration test` (Red)
  - `feat(backend): add express app scaffold and health endpoint` (Green)

---

## Phase 2 — Backend Core Foundation & Authentication

- **Prerequisites**: Phase 1 complete.
- **Exact Scope**:
  - Custom `AppError` hierarchy + global `errorHandler` middleware + `validate` Zod middleware.
  - Password hashing (`bcrypt`) and JWT sign/verify utilities.
  - `UserRepository`, `AuthService`, `AuthController`, `auth.routes.ts`.
  - Endpoints: `POST /api/auth/register`, `POST /api/auth/login`.
- **Test Requirements**:
  - **Red**: Unit tests for `AuthService`, Zod auth schemas, `errorHandler`; Supertest integration tests for register (success, email normalization, duplicate `409`, invalid input `400`, role escalation ignored) and login (success, wrong password `401`, unknown user `401`).
  - **Green**: Implement utilities, service, repository, controller, and routes until all tests pass.
  - **Refactor**: Extract token payload types and clean error mapping (Prisma `P2002` → `409`).
- **Acceptance Criteria**:
  - All unit and integration tests for Auth pass.
  - Passwords never appear in responses or logs.
- **Expected Git Commits**:
  - `test(auth): add unit and integration tests for auth middleware, registration, and login`
  - `feat(auth): implement error handling, validation, and auth endpoints`
  - `refactor(auth): extract token service and standardize error mapping`

---

## Phase 3 — Backend Event Management & Search

- **Prerequisites**: Phase 2 complete.
- **Exact Scope**:
  - `authenticate` (JWT) and `authorize(...roles)` (RBAC) middleware.
  - `EventRepository`, `EventService`, `EventController`, `event.routes.ts`.
  - Endpoints:
    - `POST /api/events` (Admin)
    - `GET /api/events` (Protected, upcoming only)
    - `GET /api/events/search` (Protected: `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`)
    - `PUT /api/events/:id` (Admin)
    - `DELETE /api/events/:id` (Admin, blocks deletion if bookings exist)
    - `POST /api/events/:id/add-seats` (Admin, transactional increment)
- **Test Requirements**:
  - **Red**: Unit tests for `EventService` & Zod event/search validators; Supertest tests covering `401` unauthenticated, `403` non-admin, duplicate `eventCode` (`409`), search filter combinations, invalid price/date ranges (`400`), `add-seats` validation (`<= 0`, past event), and `DELETE` protection when bookings exist.
  - **Green**: Implement middleware, repository, service, controller, and routes.
  - **Refactor**: Consolidate Prisma search query builder and event serialization DTO.
- **Acceptance Criteria**:
  - All 6 event endpoints match `docs/api-contract.md` and pass all unit + integration tests.
- **Expected Git Commits**:
  - `test(events): add tests for auth/rbac middleware and event CRUD/search`
  - `feat(events): implement auth guards and event management endpoints`
  - `test(events): add tests for add-seats endpoint and deletion guards`
  - `feat(events): implement add-seats and event deletion constraints`
  - `refactor(events): simplify search filter builder and event DTO mapper`

---

## Phase 4 — Backend Ticket Booking, Cancellation & Concurrency

- **Prerequisites**: Phase 3 complete.
- **Exact Scope**:
  - `BookingRepository`, `BookingService`, `BookingController`, `booking.routes.ts`.
  - Endpoints:
    - `POST /api/events/:id/book` (atomic transaction with `SELECT ... FOR UPDATE`, historical `unitPrice` & `totalPrice`, past-event guard, whole-number `>= 1` validation)
    - `GET /api/bookings/me`
    - `POST /api/bookings/:id/cancel` (strict ownership check, pre-start guard, atomic status update + seat restoration, duplicate cancel prevention)
- **Test Requirements**:
  - **Red**:
    - Unit tests for `BookingService` with injected clock & mocked repo.
    - Integration tests for booking, historical price preservation after admin price update, invalid ticket counts (`0`, `-1`, `1.5`), overselling, past events, `GET /api/bookings/me`, ownership `403` (including Admin attempting to cancel another user's booking), post-start cancel `409`, double cancel `409`.
    - Parallel concurrency tests (`Promise.all`) for last-seat contention and parallel duplicate cancellations.
  - **Green**: Implement transactional booking & cancellation repositories and services.
  - **Refactor**: Extract clean transaction helpers and verify zero duplicated validation logic.
- **Acceptance Criteria**:
  - Full backend test suite (unit + integration + concurrency) passes with high coverage.
- **Expected Git Commits**:
  - `test(bookings): add unit, integration, and concurrency tests for ticket booking`
  - `feat(bookings): implement transactional ticket booking with historical pricing`
  - `test(bookings): add tests for my bookings and booking cancellation rules`
  - `feat(bookings): implement user bookings listing and transactional cancellation`
  - `refactor(bookings): streamline transaction queries and domain guards`

---

## Phase 5 — Frontend Foundation & Authentication Pages

- **Prerequisites**: Phase 4 complete.
- **Exact Scope**:
  - Configure Tailwind CSS, `React Router`, `TanStack Query`, typed `api/client.ts`, `AuthContext`, `Navbar`, `ProtectedRoute`, `AdminRoute`.
  - Implement `LoginPage` (`/login`) and `RegisterPage` (`/register`) with client validation, loading states, and backend error display.
- **Test Requirements**:
  - **Red**: Vitest + React Testing Library tests for `LoginPage`, `RegisterPage`, and `ProtectedRoute` redirect behavior.
  - **Green**: Implement auth context, API client, and auth pages.
  - **Refactor**: Extract reusable form input and alert components.
- **Acceptance Criteria**:
  - All frontend auth tests pass; users can register, log in, and persist session cleanly.
- **Expected Git Commits**:
  - `test(frontend): add RTL tests for login, register, and protected routes`
  - `feat(frontend): implement auth context, routing, and login/register pages`
  - `refactor(frontend): extract shared form field and alert components`

---

## Phase 6 — Frontend Events Dashboard, Search & Ticket Booking Flow

- **Prerequisites**: Phase 5 complete.
- **Exact Scope**:
  - `DashboardPage` (`/`) displaying upcoming events with clean Tailwind card layout.
  - `EventFilters` component (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, reset).
  - `BookTicketModal` / inline selector allowing user to pick ticket count (`1..seatsAvailable`), displaying live total price, disabling **"Book"** button when `seatsAvailable === 0` or event has already started, and invalidating TanStack Query caches on success.
- **Test Requirements**:
  - **Red**: RTL tests for rendering events, triggering search/filter queries, disabled "Book" button on sold-out and past events, and submitting a booking.
  - **Green**: Implement dashboard, search hooks, event cards, and booking modal.
  - **Refactor**: Polish responsive grid, badges, and loading/empty states.
- **Acceptance Criteria**:
  - All dashboard, search, and booking UI tests pass.
- **Expected Git Commits**:
  - `test(frontend): add RTL tests for events dashboard, search filters, and booking flow`
  - `feat(frontend): implement upcoming events dashboard, search, and ticket booking`
  - `refactor(frontend): polish event card states and query invalidation hooks`

---

## Phase 7 — Frontend My Bookings & Admin Event Management UI

- **Prerequisites**: Phase 6 complete.
- **Exact Scope**:
  - `MyBookingsPage` (`/bookings`): lists user's bookings with event summary, tickets, historical `unitPrice`/`totalPrice`, status badge (`confirmed`/`cancelled`), and **"Cancel"** button shown/enabled only when cancellable.
  - `AdminEventsPage` (`/admin/events`): guarded by `AdminRoute`; forms/modals to create event, edit event, delete event (with confirmation), and add seats (`POST /api/events/:id/add-seats`).
- **Test Requirements**:
  - **Red**: RTL tests for My Bookings rendering, Cancel button visibility/disabled rules, cancel action, and Admin CRUD + Add Seats UI (plus non-admin route restriction).
  - **Green**: Implement `MyBookingsPage` and `AdminEventsPage` components & mutations.
  - **Refactor**: Consolidate shared modal and table/card patterns.
- **Acceptance Criteria**:
  - All frontend tests pass; full user and admin journeys work end-to-end manually against backend.
- **Expected Git Commits**:
  - `test(frontend): add RTL tests for my bookings cancellation and admin event management`
  - `feat(frontend): implement my bookings page and admin event/seat management UI`
  - `refactor(frontend): extract shared modal and confirmation dialog components`

---

## Phase 8 — End-to-End Testing, Docker Full-Stack & Submission Deliverables

- **Prerequisites**: Phase 7 complete.
- **Exact Scope**:
  - Write and run Playwright E2E suite covering all core journeys (auth, search, book, sold-out/past states, cancel + seat restoration, admin CRUD + add seats + historical price verification).
  - Add backend + frontend Dockerfiles and verify full-stack `docker compose up --build`.
  - Generate backend + frontend + E2E test & coverage reports.
  - Capture screenshots of final UI in action.
  - Author comprehensive `README.md` (overview, local setup, Docker instructions, screenshots, mandatory **"My AI Usage"** section).
  - Populate `prompts/` with complete, unedited AI chat history exports.
  - Verify Git commit history (`Red → Green → Refactor`, co-author trailers) and produce/verify `.bundle` if submitting via bundle.
- **Test Requirements**:
  - **Red → Green**: Author Playwright E2E specs and verify every spec passes reliably against live stack.
  - Final full-suite verification run (`backend` unit + integration + `frontend` RTL + `playwright` E2E).
- **Acceptance Criteria**:
  - 100% of backend, frontend, and Playwright tests pass on final commit.
  - `README.md`, screenshots, test report, and `prompts/` satisfy all PDF deliverables.
- **Expected Git Commits**:
  - `test(e2e): add playwright end-to-end test suite`
  - `chore(docker): add production/dev dockerfiles and full-stack compose config`
  - `docs: add comprehensive README, screenshots, test report, and AI prompts`
