# Database Design — Event Ticket Booking System

Database Engine: **PostgreSQL 16** managed via **Prisma ORM**.

---

## 1. Entity–Relationship Diagram

```text
+---------------------------+       1       N +----------------------------------+
|          users            |-----------------|             bookings             |
+---------------------------+                 +----------------------------------+
| PK id (UUID)              |                 | PK id (UUID)                     |
| UQ email (VARCHAR)        |                 | FK user_id -> users.id           |
|    name (VARCHAR)         |                 | FK event_id -> events.id         |
|    password_hash (TEXT)   |                 |    tickets (INTEGER)             |
|    role (Role ENUM)       |                 |    unit_price (NUMERIC(10,2))    |
|    created_at             |                 |    total_price (NUMERIC(10,2))   |
|    updated_at             |                 |    status (BookingStatus ENUM)   |
+---------------------------+                 |    booked_at (TIMESTAMPTZ)       |
                                              |    cancelled_at (TIMESTAMPTZ)    |
                                              +----------------------------------+
                                                               | N
                                                               |
                                                               | 1
                                              +----------------------------------+
                                              |              events              |
                                              +----------------------------------+
                                              | PK id (UUID)                     |
                                              | UQ event_code (VARCHAR)          |
                                              |    name (VARCHAR)                |
                                              |    venue (VARCHAR)               |
                                              |    category (VARCHAR)            |
                                              |    date_time (TIMESTAMPTZ)       |
                                              |    ticket_price (NUMERIC(10,2))  |
                                              |    seats_available (INTEGER)     |
                                              |    created_at                    |
                                              |    updated_at                    |
                                              +----------------------------------+
```

### Relationships
- **`users` → `bookings`**: One-to-Many (`1:N`). A user can have many bookings; every booking belongs to exactly one user (`bookings.user_id` → `users.id`).
- **`events` → `bookings`**: One-to-Many (`1:N`). An event can have many bookings; every booking is for exactly one event (`bookings.event_id` → `events.id`).

---

## 2. Enums & Entities Schema

### Enums
1. **`Role`**: `USER`, `ADMIN`
2. **`BookingStatus`**: `CONFIRMED`, `CANCELLED` *(serialized in API responses as `'confirmed'` / `'cancelled'` or consistent enum casing—standardized in `docs/api-contract.md` as lowercase `'confirmed'` | `'cancelled'` to match the PDF specification)*

---

### Table: `users`

| Column | Prisma Type | PostgreSQL Type | Constraints / Default | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | `UUID` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Unique user identifier |
| `name` | `String` | `VARCHAR(120)` | `NOT NULL` | Display / full name |
| `email` | `String` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Login identifier (normalized lowercase) |
| `password_hash` | `String` | `TEXT` | `NOT NULL` | `bcrypt` password hash |
| `role` | `Role` | `role` ENUM | `NOT NULL`, `DEFAULT 'USER'` | RBAC role (`USER` or `ADMIN`) |
| `created_at` | `DateTime` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | Record creation timestamp |
| `updated_at` | `DateTime` | `TIMESTAMPTZ` | `NOT NULL`, `@updatedAt` | Record update timestamp |

---

### Table: `events`

| Column | Prisma Type | PostgreSQL Type | Constraints / Default | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | `UUID` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Unique event identifier |
| `event_code` | `String` | `VARCHAR(64)` | `NOT NULL`, `UNIQUE` | Unique business code (normalized trimmed uppercase) |
| `name` | `String` | `VARCHAR(200)` | `NOT NULL` | Event title |
| `venue` | `String` | `VARCHAR(200)` | `NOT NULL` | Event venue/location |
| `category` | `String` | `VARCHAR(80)` | `NOT NULL` | Event category (e.g., `concert`, `conference`, `sports`, `theatre`) |
| `date_time` | `DateTime` | `TIMESTAMPTZ` | `NOT NULL` | Event start date and time (UTC) |
| `ticket_price` | `Decimal` | `NUMERIC(10, 2)` | `NOT NULL`, `CHECK (ticket_price >= 0)` | Current price per ticket |
| `seats_available` | `Int` | `INTEGER` | `NOT NULL`, `CHECK (seats_available >= 0)` | Remaining bookable seats |
| `created_at` | `DateTime` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | Record creation timestamp |
| `updated_at` | `DateTime` | `TIMESTAMPTZ` | `NOT NULL`, `@updatedAt` | Record update timestamp |

---

### Table: `bookings`

| Column | Prisma Type | PostgreSQL Type | Constraints / Default | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | `UUID` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Unique booking identifier |
| `user_id` | `String` | `UUID` | `NOT NULL`, `FK -> users(id) ON DELETE RESTRICT` | Owner who made the booking |
| `event_id` | `String` | `UUID` | `NOT NULL`, `FK -> events(id) ON DELETE RESTRICT` | Target event |
| `tickets` | `Int` | `INTEGER` | `NOT NULL`, `CHECK (tickets >= 1)` | Number of booked tickets |
| `unit_price` | `Decimal` | `NUMERIC(10, 2)` | `NOT NULL`, `CHECK (unit_price >= 0)` | Historical ticket price snapshot at booking time |
| `total_price` | `Decimal` | `NUMERIC(10, 2)` | `NOT NULL`, `CHECK (total_price >= 0)` | `unit_price * tickets` at booking time |
| `status` | `BookingStatus` | `booking_status` ENUM | `NOT NULL`, `DEFAULT 'CONFIRMED'` | `'CONFIRMED'` or `'CANCELLED'` |
| `booked_at` | `DateTime` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT now()` | Date and time of booking |
| `cancelled_at` | `DateTime?` | `TIMESTAMPTZ` | `NULL` | Timestamp when cancelled (if cancelled) |

---

## 3. Keys, Constraints & Integrity Guarantees

### Primary & Foreign Keys
- All tables use UUID primary keys (`id`) to avoid sequential ID enumeration.
- `bookings.user_id` references `users.id` with `ON DELETE RESTRICT` so user deletion cannot silently orphan bookings.
- `bookings.event_id` references `events.id` with `ON DELETE RESTRICT` so events with existing bookings cannot be deleted silently without explicit domain handling.

### Unique Constraints
- `users_email_unique` on `users(email)` (normalized to lowercase in service layer).
- `events_event_code_unique` on `events(event_code)` (normalized to trimmed uppercase in service layer + DB unique index).

### Database-Level `CHECK` Constraints (via SQL migration)
Prisma does not emit `CHECK` constraints directly in `schema.prisma`, so the initial Prisma migration SQL will explicitly include:
- `ALTER TABLE events ADD CONSTRAINT events_seats_available_non_negative CHECK (seats_available >= 0);`
- `ALTER TABLE events ADD CONSTRAINT events_ticket_price_non_negative CHECK (ticket_price >= 0);`
- `ALTER TABLE bookings ADD CONSTRAINT bookings_tickets_positive CHECK (tickets >= 1);`
- `ALTER TABLE bookings ADD CONSTRAINT bookings_prices_non_negative CHECK (unit_price >= 0 AND total_price >= 0);`

These guarantee that even under unexpected bugs or external writes, PostgreSQL will never allow negative seats or zero-ticket bookings.

---

## 4. Indexing Strategy

| Table | Index | Columns | Rationale |
| :--- | :--- | :--- | :--- |
| `users` | `users_email_key` (Unique) | `(email)` | Fast login lookup and email uniqueness enforcement |
| `events` | `events_event_code_key` (Unique) | `(event_code)` | Fast duplicate `eventCode` enforcement on create/update |
| `events` | `idx_events_date_time` | `(date_time)` | Accelerates `GET /api/events` upcoming filter (`date_time > NOW()`) and `ORDER BY date_time ASC` |
| `events` | `idx_events_category_date_time` | `(category, date_time)` | Accelerates category + upcoming date range filtering in `GET /api/events/search` |
| `events` | `idx_events_ticket_price` | `(ticket_price)` | Accelerates `minPrice` / `maxPrice` range searches |
| `bookings` | `idx_bookings_user_booked_at` | `(user_id, booked_at DESC)` | Accelerates `GET /api/bookings/me` sorted by newest first |
| `bookings` | `idx_bookings_event_id` | `(event_id)` | Accelerates checking if an event has existing bookings before `DELETE /api/events/:id` |

---

## 5. Database Transactions for Critical Workflows

### 5.1 Booking Transaction (`POST /api/events/:id/book`)

Prevents overselling under high concurrency and captures historical pricing atomically:

```text
BEGIN TRANSACTION (READ COMMITTED with row-level lock / atomic conditional update)

1. Validate input (`tickets` is integer >= 1) BEFORE opening transaction.
2. Lock target event row:
   SELECT id, date_time, ticket_price, seats_available
   FROM events
   WHERE id = $eventId
   FOR UPDATE;
   - If not found -> ROLLBACK -> throw NotFoundError (404).
   - If event.date_time <= NOW() -> ROLLBACK -> throw ConflictError (409: "Cannot book a past event").
   - If event.seats_available < $tickets -> ROLLBACK -> throw ConflictError (409: "Insufficient seats available").
3. Decrement seats atomically:
   UPDATE events
   SET seats_available = seats_available - $tickets, updated_at = NOW()
   WHERE id = $eventId;
4. Snapshot historical price & create booking:
   unitPrice  = event.ticket_price
   totalPrice = unitPrice * $tickets
   INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status, booked_at)
   VALUES ($userId, $eventId, $tickets, unitPrice, totalPrice, 'CONFIRMED', NOW())
   RETURNING *;

COMMIT TRANSACTION
```

**Why `SELECT ... FOR UPDATE` inside `prisma.$transaction`?**
- Two concurrent requests for the last 2 seats serialize cleanly at step 2: the second transaction blocks until the first commits, then reads the updated `seats_available = 0`, fails the `seats_available < tickets` guard, rolls back cleanly, and returns `409 Conflict` with zero overselling.

### 5.2 Cancellation Transaction (`POST /api/bookings/:id/cancel`)

Prevents duplicate cancellations, enforces ownership and pre-event timing, and restores seats atomically:

```text
BEGIN TRANSACTION

1. Lock booking row joined with event start time:
   SELECT b.*, e.date_time AS event_date_time
   FROM bookings b
   JOIN events e ON e.id = b.event_id
   WHERE b.id = $bookingId
   FOR UPDATE OF b;
   - If not found -> ROLLBACK -> throw NotFoundError (404).
   - If b.user_id !== $currentUserId -> ROLLBACK -> throw ForbiddenError (403: "You can only cancel your own bookings").
   - If b.status === 'CANCELLED' -> ROLLBACK -> throw ConflictError (409: "Booking is already cancelled").
   - If b.event_date_time <= NOW() -> ROLLBACK -> throw ConflictError (409: "Cannot cancel booking after event has started").
2. Lock and restore event seats:
   UPDATE events
   SET seats_available = seats_available + b.tickets, updated_at = NOW()
   WHERE id = b.event_id;
3. Mark booking cancelled:
   UPDATE bookings
   SET status = 'CANCELLED', cancelled_at = NOW()
   WHERE id = $bookingId
   RETURNING *;

COMMIT TRANSACTION
```

**Deadlock Prevention**:
- Notice that `book` locks `events` (only `events`), while `cancel` locks `bookings` first and only touches `events` inside the transaction. If two operations ever lock both `events` and `bookings`, lock order should be consistent—alternatively in `cancel`, locking `events` before or immediately via `SELECT ... FROM bookings ... FOR UPDATE` then `UPDATE events` cannot deadlock with `book` because `book` never locks existing `bookings` rows (it only `INSERT`s a new booking row).

### 5.3 Add Seats Transaction (`POST /api/events/:id/add-seats`)

```text
BEGIN TRANSACTION
1. Lock event row (SELECT ... FOR UPDATE) or perform atomic update:
   - If not found -> 404 Not Found.
   - If event.date_time <= NOW() -> 409 Conflict ("Cannot add seats to a past event").
2. UPDATE events
   SET seats_available = seats_available + $seats, updated_at = NOW()
   WHERE id = $eventId
   RETURNING *;
COMMIT TRANSACTION
```
