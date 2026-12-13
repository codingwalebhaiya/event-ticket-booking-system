# API Contract — Event Ticket Booking System

Base URL: `/api`
Content-Type: `application/json`

---

## 1. Conventions & Common Responses

### Authentication Header
Protected endpoints require:
```http
Authorization: Bearer <jwt_token>
```

### Standard Success Envelope
```json
{
  "success": true,
  "data": { ... }
}
```

### Standard Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error summary",
    "details": [
      { "field": "email", "message": "Invalid email format" }
    ]
  }
}
```

### Common Auth & Validation Error Codes
- `400 Bad Request`: Zod validation failure (`VALIDATION_ERROR`) or malformed request (`BAD_REQUEST`).
- `401 Unauthorized`: Missing, malformed, expired, or invalid JWT (`UNAUTHORIZED`), or invalid login credentials.
- `403 Forbidden`: Authenticated user lacks required `ADMIN` role or resource ownership (`FORBIDDEN`).
- `404 Not Found`: Target resource (`event` or `booking`) does not exist (`NOT_FOUND`).
- `409 Conflict`: Business rule conflict (duplicate email, duplicate `eventCode`, insufficient seats, past event, double cancellation) (`CONFLICT`).

---

## 2. Authentication Endpoints

### 2.1 `POST /api/auth/register`
Register a new standard user (`role = 'USER'`).
- **Auth**: Public
- **Authorization**: None (client cannot specify `role`)

**Request Body**:
```json
{
  "name": "Alice Johnson",
  "email": "alice@example.com",
  "password": "Password123!"
}
```
Validation rules:
- `name`: string, trimmed, 2–120 chars.
- `email`: valid email, trimmed, normalized lowercase.
- `password`: string, min 8 chars, max 72 chars.

**Success Response (`201 Created`)**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "b6c7e2c1-1111-4444-8888-1234567890ab",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "role": "USER",
      "createdAt": "2026-12-11T20:00:00.000Z"
    },
    "token": "<jwt_token>"
  }
}
```

**Error Responses**:
- `400 Bad Request`: Missing/invalid `name`, `email`, or weak `password`.
- `409 Conflict`: Email already registered (`"Email is already registered"`).

---

### 2.2 `POST /api/auth/login`
Authenticate an existing user and issue a JWT.
- **Auth**: Public
- **Authorization**: None

**Request Body**:
```json
{
  "email": "alice@example.com",
  "password": "Password123!"
}
```
Validation rules:
- `email`: valid email, trimmed, normalized lowercase.
- `password`: non-empty string.

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "b6c7e2c1-1111-4444-8888-1234567890ab",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "role": "USER"
    },
    "token": "<jwt_token>"
  }
}
```

**Error Responses**:
- `400 Bad Request`: Missing or malformed email/password.
- `401 Unauthorized`: Invalid email or password (`"Invalid email or password"`).

---

## 3. Event Endpoints (Protected)

> **Note per Assessment PDF**: All endpoints under `/api/events` require a valid JWT (`401 Unauthorized` if missing/invalid).

### Event Object Shape
```json
{
  "id": "e1a2b3c4-2222-4444-8888-abcdefabcdef",
  "eventCode": "CONF-2027-01",
  "name": "Global TypeScript Summit",
  "venue": "Grand Convention Hall",
  "category": "conference",
  "dateTime": "2027-05-15T09:00:00.000Z",
  "ticketPrice": 149.99,
  "seatsAvailable": 200,
  "createdAt": "2026-12-11T20:05:00.000Z",
  "updatedAt": "2026-12-11T20:05:00.000Z"
}
```

---

### 3.1 `POST /api/events`
Create a new event.
- **Auth**: Required (JWT)
- **Authorization**: `ADMIN` only (`403 Forbidden` for `USER`)

**Request Body**:
```json
{
  "eventCode": "CONF-2027-01",
  "name": "Global TypeScript Summit",
  "venue": "Grand Convention Hall",
  "category": "conference",
  "dateTime": "2027-05-15T09:00:00.000Z",
  "ticketPrice": 149.99,
  "seatsAvailable": 200
}
```
Validation rules:
- `eventCode`: string, trimmed, uppercased, 2–64 chars.
- `name`: string, trimmed, 2–200 chars.
- `venue`: string, trimmed, 2–200 chars.
- `category`: string, trimmed, 2–80 chars (e.g., `concert`, `conference`, `sports`, `theatre`).
- `dateTime`: valid ISO-8601 datetime string (must be a future datetime on creation).
- `ticketPrice`: finite number `>= 0` (at most 2 decimal places).
- `seatsAvailable`: whole number integer `>= 0` (or `>= 1`; allowing `>= 0` lets admin create sold-out/pending events and add seats via `add-seats`, or `>= 1`—allow `>= 0` integer).

**Success Response (`201 Created`)**:
```json
{
  "success": true,
  "data": {
    "event": { ... }
  }
}
```

**Error Responses**:
- `400 Bad Request`: Validation error (missing fields, negative price, fractional seats, past `dateTime` on creation).
- `401 Unauthorized`: Missing/invalid JWT.
- `403 Forbidden`: Authenticated user is not `ADMIN`.
- `409 Conflict`: `eventCode` already exists (`"An event with this event code already exists"`).

---

### 3.2 `GET /api/events`
Retrieve all upcoming events (`dateTime > now`), ordered chronologically (`dateTime ASC`).
- **Auth**: Required (JWT)
- **Authorization**: `USER` or `ADMIN`

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "events": [ ... ]
  }
}
```

**Error Responses**:
- `401 Unauthorized`: Missing/invalid JWT.

---

### 3.3 `GET /api/events/search`
Search and filter events by name, venue, category, date range, or price range.
- **Auth**: Required (JWT)
- **Authorization**: `USER` or `ADMIN`

**Query Parameters** (all optional):
| Param | Type | Behavior |
| :--- | :--- | :--- |
| `name` | `string` | Case-insensitive partial match (`ILIKE %name%`) |
| `venue` | `string` | Case-insensitive partial match (`ILIKE %venue%`) |
| `category` | `string` | Case-insensitive exact or partial match |
| `startDate` | ISO-8601 date/datetime | `dateTime >= startDate` |
| `endDate` | ISO-8601 date/datetime | `dateTime <= endDate` |
| `minPrice` | `number >= 0` | `ticketPrice >= minPrice` |
| `maxPrice` | `number >= 0` | `ticketPrice <= maxPrice` |

Validation rules:
- If both `startDate` and `endDate` are provided, `startDate <= endDate`.
- If both `minPrice` and `maxPrice` are provided, `minPrice <= maxPrice`.
- By default, if neither `startDate` nor `endDate` is provided, return upcoming events (`dateTime > now`) unless explicitly queried by date range.

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "events": [ ... ]
  }
}
```

**Error Responses**:
- `400 Bad Request`: Invalid date format, invalid price number, `minPrice > maxPrice`, or `startDate > endDate`.
- `401 Unauthorized`: Missing/invalid JWT.

---

### 3.4 `PUT /api/events/:id`
Update an event's details.
- **Auth**: Required (JWT)
- **Authorization**: `ADMIN` only

**Path Parameters**:
- `id`: Event UUID (`400` if invalid UUID format)

**Request Body** (partial or full event fields):
```json
{
  "eventCode": "CONF-2027-01",
  "name": "Global TypeScript Summit 2027",
  "venue": "Main Arena",
  "category": "conference",
  "dateTime": "2027-05-16T09:00:00.000Z",
  "ticketPrice": 175.00,
  "seatsAvailable": 250
}
```
Validation rules:
- At least one updatable field must be provided.
- Same field constraints as `POST /api/events` (note: updating `ticketPrice` does NOT change prices on existing bookings).

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "event": { ... }
  }
}
```

**Error Responses**:
- `400 Bad Request`: Invalid UUID or invalid field values.
- `401 Unauthorized`: Missing/invalid JWT.
- `403 Forbidden`: Not `ADMIN`.
- `404 Not Found`: Event not found.
- `409 Conflict`: Updated `eventCode` belongs to another event.

---

### 3.5 `DELETE /api/events/:id`
Delete an event.
- **Auth**: Required (JWT)
- **Authorization**: `ADMIN` only

**Path Parameters**:
- `id`: Event UUID

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "message": "Event deleted successfully",
    "id": "e1a2b3c4-2222-4444-8888-abcdefabcdef"
  }
}
```

**Error Responses**:
- `400 Bad Request`: Invalid UUID.
- `401 Unauthorized`: Missing/invalid JWT.
- `403 Forbidden`: Not `ADMIN`.
- `404 Not Found`: Event not found.
- `409 Conflict`: Event has existing bookings and cannot be deleted (`"Cannot delete an event with existing bookings"`).

---

## 4. Booking & Seat Management Endpoints (Protected)

### Booking Object Shape
```json
{
  "id": "f9d8c7b6-3333-4444-8888-112233445566",
  "userId": "b6c7e2c1-1111-4444-8888-1234567890ab",
  "eventId": "e1a2b3c4-2222-4444-8888-abcdefabcdef",
  "tickets": 2,
  "unitPrice": 149.99,
  "totalPrice": 299.98,
  "status": "confirmed",
  "bookedAt": "2026-12-11T20:30:00.000Z",
  "cancelledAt": null,
  "event": {
    "id": "e1a2b3c4-2222-4444-8888-abcdefabcdef",
    "eventCode": "CONF-2027-01",
    "name": "Global TypeScript Summit",
    "venue": "Grand Convention Hall",
    "category": "conference",
    "dateTime": "2027-05-15T09:00:00.000Z"
  }
}
```

---

### 4.1 `POST /api/events/:id/book`
Book tickets for an upcoming event.
- **Auth**: Required (JWT)
- **Authorization**: `USER` or `ADMIN`

**Path Parameters**:
- `id`: Event UUID

**Request Body**:
```json
{
  "tickets": 2
}
```
Validation rules:
- `tickets`: integer (whole number) `>= 1`. Fractional values (`1.5`), `0`, negative numbers, strings, or missing field must fail with `400 Bad Request`.

**Success Response (`201 Created`)**:
```json
{
  "success": true,
  "data": {
    "booking": { ... },
    "seatsRemaining": 198
  }
}
```

**Error Responses**:
- `400 Bad Request`: Invalid event UUID or `tickets` is not a whole number `>= 1` (`seatsAvailable` unchanged).
- `401 Unauthorized`: Missing/invalid JWT.
- `404 Not Found`: Event not found.
- `409 Conflict`:
  - Event date/time has already passed (`"Cannot book tickets for a past event"`).
  - `tickets > seatsAvailable` or `seatsAvailable === 0` (`"Not enough seats available"`).

---

### 4.2 `POST /api/events/:id/add-seats`
Add additional seats to an event.
- **Auth**: Required (JWT)
- **Authorization**: `ADMIN` only

**Path Parameters**:
- `id`: Event UUID

**Request Body**:
```json
{
  "seats": 50
}
```
Validation rules:
- `seats`: integer (whole number) `>= 1`.

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "event": { ... }
  }
}
```

**Error Responses**:
- `400 Bad Request`: Invalid event UUID or `seats` is not a whole number `>= 1`.
- `401 Unauthorized`: Missing/invalid JWT.
- `403 Forbidden`: Authenticated user is not `ADMIN`.
- `404 Not Found`: Event not found.
- `409 Conflict`: Cannot add seats to an event that has already started/passed.

---

### 4.3 `GET /api/bookings/me`
Retrieve all bookings made by the currently authenticated user, ordered by `bookedAt DESC`.
- **Auth**: Required (JWT)
- **Authorization**: Authenticated user (returns only `userId === req.user.id`)

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "bookings": [ ... ]
  }
}
```

**Error Responses**:
- `401 Unauthorized`: Missing/invalid JWT.

---

### 4.4 `POST /api/bookings/:id/cancel`
Cancel a confirmed booking and restore its tickets to the event's `seatsAvailable`.
- **Auth**: Required (JWT)
- **Authorization**: Booking owner only (`booking.userId === req.user.id`)

**Path Parameters**:
- `id`: Booking UUID

**Request Body**: None (or empty `{}`)

**Success Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "booking": {
      "id": "f9d8c7b6-3333-4444-8888-112233445566",
      "status": "cancelled",
      "cancelledAt": "2026-12-11T21:00:00.000Z",
      ...
    }
  }
}
```

**Error Responses**:
- `400 Bad Request`: Invalid booking UUID.
- `401 Unauthorized`: Missing/invalid JWT.
- `403 Forbidden`: Authenticated user does not own this booking (`"You are not authorized to cancel this booking"`).
- `404 Not Found`: Booking not found.
- `409 Conflict`:
  - Booking is already `cancelled` (`"Booking has already been cancelled"`).
  - Event has already started/passed (`"Cannot cancel a booking after the event has started"`).

---

## 5. Supporting Infrastructure Endpoint (Non-Domain)

### `GET /api/health`
- **Auth**: Public
- **Purpose**: Docker Compose / load balancer liveness & database connectivity check.
- **Response (`200 OK`)**: `{ "success": true, "data": { "status": "ok" } }`
