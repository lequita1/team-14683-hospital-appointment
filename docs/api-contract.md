# v1 REST API Contract — TEAM-14683 Hospital Appointment (CM-PROJ-013)

> **Status:** Draft v1 Contract (Pre-Implementation). Frontend teams may mock against these schemas immediately while backend services are built in parallel.
>
> **Scope reminder:** This API coordinates **appointment availability only**. It contains **no medical diagnosis endpoints** and must only be populated with **fictional test data**.

---

## 1. Conventions

- **Base URL:** `http://localhost:5000/api/v1` (configured on the frontend via `NEXT_PUBLIC_API_BASE_URL`).
- **Content Type:** `application/json; charset=utf-8` for all request and response bodies.
- **Timestamps:** ISO-8601 UTC strings (e.g., `2026-01-15T09:30:00.000Z`).
- **Identifiers:** Stringified MongoDB ObjectIds (e.g., `"678791a2c4b8e10012ab3456"`).
- **Pagination Query Params:** `?page=1&limit=20` (defaults: `page=1`, `limit=20`, max `limit=100`).

### Response Envelopes

**Success (`2xx`)**

```json
{
  "success": true,
  "data": {},
  "message": "Optional human-readable summary",
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```

- `meta` is optional and included on paginated list responses.

**Error (`4xx` / `5xx`)**

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Safe, user-facing description of the error.",
    "details": [
      {
        "field": "slotId",
        "issue": "Required field is missing."
      }
    ]
  }
}
```

- `details` is optional and primarily returned on validation failures (`400` / `422`).
- Never return stack traces, database credentials, or internal query strings in production responses.

### HTTP Status Codes

| Status | Meaning | Typical Error Code(s) |
| --- | --- | --- |
| `200` | OK — request succeeded | — |
| `201` | Created — resource created | — |
| `400` | Bad Request — malformed JSON, invalid ID format, bad query syntax | `BAD_REQUEST`, `INVALID_ID` |
| `401` | Unauthorized — missing, expired, or invalid JWT/session | `UNAUTHORIZED`, `TOKEN_EXPIRED` |
| `403` | Forbidden — authenticated but role or ownership check failed | `FORBIDDEN`, `INSUFFICIENT_ROLE` |
| `404` | Not Found — requested resource does not exist | `NOT_FOUND` |
| `409` | Conflict — state or concurrency conflict (e.g., slot already booked) | `SLOT_ALREADY_BOOKED`, `INVALID_STATE_TRANSITION`, `DUPLICATE_ENTRY` |
| `422` | Unprocessable Entity — payload schema/business validation failed | `VALIDATION_ERROR` |
| `500` | Internal Server Error — unexpected failure | `INTERNAL_ERROR` |

---

## 2. Authentication & RBAC Matrix

### Authentication Mechanism

- Standard Bearer JWT (`Authorization: Bearer <token>`) **or** secure `HttpOnly`, `SameSite` cookie carrying the signed session token (exact transport finalized by Member 1 on `feat/auth-rbac`).
- All protected routes validate the token server-side and derive `req.user` (`{ id, role, email }`) from the verified token/database record — never trust `role` or `patientId` sent in a client request body.
- **Roles:** `patient`, `receptionist`, `clinician`.
- **Patient Record Isolation:** On every patient-scoped endpoint, the backend enforces ownership server-side (`appointment.patientId === authenticatedPatient._id`). Attempts by one patient to read or modify another patient's record return `403 FORBIDDEN`.
- **Role-Restricted Notes:** Appointment `notes` are **never** included in patient-facing appointment responses (`GET /appointments/me`, `GET /appointments/:id` when called by a `patient`). Only authorized staff roles (`clinician`, and `receptionist` for `staff_internal` notes only) can read them via the dedicated `/notes` endpoint.

### Access Matrix

| Capability / Endpoint Group | Public (Unauth) | `patient` | `receptionist` | `clinician` |
| --- | :---: | :---: | :---: | :---: |
| Auth (`/auth/register`, `/auth/login`) | Allow | Allow | Allow | Allow |
| Auth (`/auth/logout`, `/auth/me`) | `401` | Self | Self | Self |
| Directory (`GET /clinicians`, `GET /clinicians/:id`, `GET /specialties`) | Read-only (public active listings) | Read-only | Read-only | Read-only |
| View Open Slots (`GET /clinicians/:id/slots`) | Read-only (open times only, no patient info) | Read-only | Read-only | Read-only |
| Book Appointment (`POST /appointments`) | `401` | Own only | On behalf of patient | `403` |
| List My Appointments (`GET /appointments/me`) | `401` | Own only | `403` (use `GET /appointments`) | Own schedule only |
| List All Appointments (`GET /appointments`) | `401` | `403` | List/filter all (display summaries, no `notes`) | `403` |
| Search Patients (`GET /patients`) | `401` | `403` | Search fictional patient profiles (booking lookup) | `403` |
| View Appointment (`GET /appointments/:id`) | `401` | Own only (no internal notes) | Any (operational fields) | Assigned only |
| Reschedule / Cancel (`PATCH /appointments/:id/reschedule`, `.../cancel`) | `401` | Own only | Any | Assigned (cancel/update per policy) |
| Queue & Check-in (`POST /queue/check-in`, `GET /queue`, `PATCH /queue/:id/status`) | `401` | `403` | Full clinic queue | Assigned clinician queue (read & advance consultation) |
| Reminders (`GET/POST /appointments/:id/reminders`, `PATCH /reminders/:id`) | `401` | Read own (create/update `403`) | Create/read/update | Read assigned |
| Appointment Notes (`GET/POST /appointments/:id/notes`) | `401` | `403` | `GET`: `200` (`staff_internal` only; `clinician_only` filtered out) / `POST`: `staff_internal` only (`clinician_only` returns `403 FORBIDDEN`) | Full read/create on assigned visits (`clinician_only` & `staff_internal`) |

---

## 3. Data Models (MongoDB / Mongoose)

The 6 core domain entities below live in MongoDB. *(An internal `User` collection handles authentication credentials, password hashes, and `role` mapping referenced by `Patient.userId` and `Clinician.userId`.)* All collections include `createdAt` and `updatedAt` timestamps.

### 3.1 `Patient`

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key (serialized as `id`) |
| `userId` | ObjectId (ref `User`) | Required, unique — owner reference for server-side isolation |
| `fullName` | String | Required, trimmed, fictional test name |
| `email` | String | Required, unique, lowercase |
| `phone` | String | Optional, fictional test format |
| `dateOfBirth` | Date | Optional (ISO date); registration does not collect it, so do not invent a value |
| `isFictionalData` | Boolean | Required, default `true` (guardrail for demo/seed records) |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Indexes:** `{ userId: 1 }` (unique), `{ email: 1 }` (unique).

### 3.2 `Clinician`

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `userId` | ObjectId (ref `User`) | Required, unique |
| `fullName` | String | Required, trimmed |
| `specialty` | String | Required, trimmed (e.g., `"Family Medicine"`, `"Pediatrics"`) |
| `department` | String | Required, trimmed (e.g., `"Outpatient Clinic A"`) |
| `bio` | String | Optional, short public profile |
| `isActive` | Boolean | Required, default `true` |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Indexes:** `{ userId: 1 }` (unique), `{ specialty: 1, isActive: 1 }`, `{ department: 1, isActive: 1 }`, text index on `{ fullName: "text", specialty: "text", department: "text" }` for directory search.

### 3.3 `Schedule`

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `clinicianId` | ObjectId (ref `Clinician`) | Required |
| `dayOfWeek` | Number (0–6) | Optional when `effectiveFrom`/`effectiveTo` date range is used (0 = Sun .. 6 = Sat) |
| `effectiveFrom` | Date | Optional start date for temporary/range-based schedule |
| `effectiveTo` | Date | Optional end date for temporary/range-based schedule |
| `startTime` | String | Required, 24h `"HH:mm"` (clinic local time, e.g., `"09:00"`) |
| `endTime` | String | Required, 24h `"HH:mm"` (must be after `startTime`) |
| `slotDurationMinutes` | Number | Required, min `10`, max `120` (e.g., `30`) |
| `isActive` | Boolean | Required, default `true` |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Indexes:** `{ clinicianId: 1, isActive: 1, dayOfWeek: 1 }`.

### 3.4 `Slot`

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `clinicianId` | ObjectId (ref `Clinician`) | Required |
| `scheduleId` | ObjectId (ref `Schedule`) | Required |
| `startAt` | Date | Required (UTC) |
| `endAt` | Date | Required (UTC, must be after `startAt`) |
| `status` | String (enum) | `"available" \| "booked" \| "blocked"`, default `"available"` |
| `activeAppointmentId` | ObjectId (ref `Appointment`) \| `null` | Nullable; set atomically when booked, cleared on cancel/reschedule |
| `version` | Number | Optimistic concurrency / lock counter, default `0`, incremented on state change |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Indexes:**
- **Unique compound index:** `{ clinicianId: 1, startAt: 1 }` (prevents duplicate slots for the same clinician at the same timestamp).
- Lookup index: `{ clinicianId: 1, status: 1, startAt: 1 }`.

### 3.5 `Appointment`

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `patientId` | ObjectId (ref `Patient`) | Required |
| `clinicianId` | ObjectId (ref `Clinician`) | Required |
| `slotId` | ObjectId (ref `Slot`) | Required |
| `startAt` / `endAt` | Date | Required UTC snapshot of the booked slot; update both when rescheduling |
| `reasonForVisit` | String | Optional, brief administrative reason (no diagnostic data) |
| `status` | String (enum) | `"booked" \| "checked_in" \| "completed" \| "cancelled" \| "rescheduled" \| "no_show"`, default `"booked"` |
| `statusHistory` | Array\<Subdoc\> | Required; entries: `{ status, changedBy: ObjectId(User), reason?: String, changedAt: Date }` |
| `reminder` | Object (subdoc) | Core 05 sandbox summary: `{ channel: "email" \| "sms" \| "in_app", scheduledFor: Date, status: "pending" \| "sent" \| "failed" \| "cancelled", sentAt?: Date }`. Kept synced to the latest `Reminder` document (Section 3.6.1) for compatibility with existing booking, reschedule, and cancel responses. |
| `notes` | Array\<Subdoc\> | Core 06 entries: `{ authorId: ObjectId(User), authorRole: "clinician" \| "receptionist", visibility: "clinician_only" \| "staff_internal", content: String, createdAt: Date }`. **Strictly excluded from patient API responses** (no field projection sent to patient role). |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Indexes:**
- **Unique partial index (anti-double-booking backstop):** `{ slotId: 1 }` with `partialFilterExpression: { status: { $in: ["booked", "checked_in", "completed"] } }`.
- Patient lookup: `{ patientId: 1, createdAt: -1 }`.
- Clinician lookup: `{ clinicianId: 1, status: 1, createdAt: -1 }`.

### 3.6 `Queue`

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `appointmentId` | ObjectId (ref `Appointment`) | Required, **unique** (one queue entry per appointment) |
| `clinicianId` | ObjectId (ref `Clinician`) | Required |
| `queueDate` | String | Required, `"YYYY-MM-DD"` (clinic local date) |
| `ticketNumber` | String | Required (e.g., `"A-014"`), unique within `{ queueDate, ticketNumber }` |
| `status` | String (enum) | `"waiting" \| "called" \| "in_consultation" \| "completed" \| "skipped"`, default `"waiting"` |
| `checkedInAt` | Date | Required |
| `calledAt` | Date \| `null` | Optional |
| `completedAt` | Date \| `null` | Optional |
| `handledBy` | ObjectId (ref `User`) | Required (staff user who checked in or last updated the entry) |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Indexes:**
- **Unique index:** `{ appointmentId: 1 }`.
- **Unique compound index:** `{ queueDate: 1, ticketNumber: 1 }`.
- Live board query: `{ clinicianId: 1, queueDate: 1, status: 1, checkedInAt: 1 }`.

An internal `QueueCounter` collection stores `{ _id: "YYYY-MM-DD", seq: Number }`
for each clinic-local date. The date key is unique via MongoDB's `_id` index;
`seq` starts at zero and is a non-negative integer. Check-in will increment it
transactionally to allocate one clinic-wide `A-` ticket series per day.
Clinic-local dates use the fixed `CLINIC_UTC_OFFSET_MINUTES` offset.

Check-in is receptionist-only and accepts the strict body `{ "appointmentId": "..." }`.
Only `booked` appointments on today's clinic-local date can be checked in.
An existing ticket returns `409 DUPLICATE_ENTRY`; invalid state or another
appointment date returns `409 INVALID_STATE_TRANSITION`. The appointment update,
daily counter increment, and ticket insert run in one transaction, returning
`201` with message `Patient checked in and added to queue.` on success.

`GET /queue` permits receptionists and clinicians. Its strict query accepts
`date` (`YYYY-MM-DD`, default clinic-local today), `clinicianId`, `status`,
`page` (default 1), and `limit` (default 20, maximum 100). Without `status`,
all entries for that date are returned, including `completed` and `skipped`.
Clinicians are always scoped to their own profile, ignoring any supplied
`clinicianId`; no linked profile returns an empty list. Receptionists may filter
by clinician. Results are ordered by `checkedInAt` ascending and include `meta`.
Queue listing, check-in, and status responses include `patient: { id, fullName }` and
`clinician: { id, fullName, specialty, department }` summaries, or `null` if
the related profile no longer exists. Emails and appointment notes are excluded.

#### 3.6.1 `Reminder` (Core 05 Delivery Log Collection)

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key (serialized as `id`) |
| `appointmentId` | ObjectId (ref `Appointment`) | Required |
| `channel` | String (enum) | `"email" \| "sms" \| "in_app"`, required |
| `scheduledFor` | Date | Required (UTC) |
| `status` | String (enum) | `"pending" \| "sent" \| "failed" \| "cancelled"`, default `"pending"` |
| `sentAt` | Date \| `null` | Nullable; set when simulated delivery succeeds |
| `attemptCount` | Number | Required, default `0` |
| `mode` | String (enum) | `"sandbox"`, required (no live external provider calls) |
| `note` | String | Optional, trimmed, max `300` chars (administrative note only) |
| `createdBy` | ObjectId (ref `User`) | Required |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps |

**Indexes:** `{ appointmentId: 1, createdAt: -1 }`, `{ status: 1, scheduledFor: 1 }`.

### 3.7 Double-Booking Prevention & Atomic Slot Release

1. **Booking (`POST /appointments`)**
   - Execute inside a **MongoDB multi-document transaction** (`session.withTransaction`):
     1. Atomically claim the slot using `Slot.findOneAndUpdate({ _id: slotId, status: "available" }, { $set: { status: "booked", activeAppointmentId: newAppointmentId }, $inc: { version: 1 } }, { new: true, session })`.
     2. If no document matches, abort the transaction and return `409 Conflict` (`SLOT_ALREADY_BOOKED`).
     3. Insert the `Appointment` document referencing `slotId` inside the same transaction.
     4. The unique partial index on `Appointment.slotId` for active statuses provides a database-level safety net against race conditions.
2. **Cancellation (`PATCH /appointments/:id/cancel`)**
   - Inside a MongoDB transaction:
     1. Verify ownership / role and confirm current status allows cancellation (e.g., `booked` or `checked_in` per policy).
     2. Set `Appointment.status = "cancelled"` and append a `statusHistory` entry.
     3. Atomically release the slot: `Slot.findOneAndUpdate({ _id: appointment.slotId, activeAppointmentId: appointment._id }, { $set: { status: "available", activeAppointmentId: null }, $inc: { version: 1 } }, { session })`.
3. **Reschedule (`PATCH /appointments/:id/reschedule`)**
   - Inside a single transaction: atomically claim the new slot (returning `409` if unavailable), update the existing appointment's `slotId`, `startAt`, `endAt`, and reminder, append `rescheduled` then `booked` history entries, and release the old slot back to `"available"`.
   - The appointment ID remains unchanged. The target slot must belong to the same clinician; selecting another clinician's slot returns `422`.

#### Booking defaults and implementation policy

- A missing `Patient` profile is created from the authenticated `User` on the first booking. `dateOfBirth` remains omitted rather than using an invented value.
- Appointment `startAt` and `endAt` are snapshots of the claimed slot and are refreshed during rescheduling.
- Clinic-local schedule times use the fixed integer `CLINIC_UTC_OFFSET_MINUTES` offset (default `480`). This configuration does not apply daylight-saving transitions.
- Patients may cancel only `booked` appointments. Receptionists and the assigned clinician may cancel `booked` or `checked_in` appointments. If a checked-in appointment has a queue entry, the queue implementation is responsible for marking that ticket `skipped` in the same coordinated transition.
- All booking, cancellation, and rescheduling writes require a MongoDB replica set because the services use multi-document transactions.

---

## 4. REST Endpoints (`/api/v1`)

### 4.1 Auth

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a new `patient` account (always assigns `role: "patient"` server-side). |
| `POST` | `/auth/login` | Public | Authenticate with email + password; returns token/session and user summary. |
| `POST` | `/auth/logout` | Authenticated | Invalidate/clear current session or cookie. |
| `GET` | `/auth/me` | Authenticated | Return current authenticated user profile and linked `patientId` / `clinicianId`. |

### 4.2 Core 01 — Clinician Directory

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/clinicians` | Public (read-only) | List active clinicians. Query params: `search`, `specialty`, `department`, `active` (staff only for inactive), `page`, `limit`. |
| `GET` | `/clinicians/:id` | Public (read-only) | Get public profile details for a single clinician. |
| `GET` | `/specialties` | Public (read-only) | List distinct active specialties for filter dropdowns. |

### 4.3 Core 02 — Availability & Booking

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/clinicians/:id/slots` | Public (read-only) | List clinician time slots. Query params: `from` (ISO date), `to` (ISO date), `status` (defaults to `available` for non-staff). No patient details exposed. |
| `POST` | `/appointments` | `patient`, `receptionist` | Atomically claim a slot and create a booked appointment. |
| `GET` | `/appointments/me` | `patient`, `clinician` | List caller's own appointments (patients see own; clinicians see assigned). Query params: `status`, `from`, `to`, `page`, `limit`. Internal `notes` excluded for patients. |
| `GET` | `/appointments/:id` | `patient` (own), `receptionist`, `clinician` (assigned) | Fetch appointment details. Returns `403` for other patients / unassigned clinicians. Internal `notes` excluded for patients. |

#### Sample Request — `POST /api/v1/appointments`

```json
{
  "clinicianId": "678791a2c4b8e10012ab1111",
  "slotId": "678791a2c4b8e10012ab2222",
  "reasonForVisit": "Routine follow-up check"
}
```

*(When called by a `receptionist`, an explicit `"patientId"` field is required. When called by a `patient`, `patientId` is derived server-side from the authenticated user.)*

#### Sample Success Response — `201 Created`

```json
{
  "success": true,
  "message": "Appointment booked successfully.",
  "data": {
    "id": "678791a2c4b8e10012ab3333",
    "patientId": "678791a2c4b8e10012ab0001",
    "clinicianId": "678791a2c4b8e10012ab1111",
    "slotId": "678791a2c4b8e10012ab2222",
    "startAt": "2026-01-20T01:00:00.000Z",
    "endAt": "2026-01-20T01:30:00.000Z",
    "status": "booked",
    "reasonForVisit": "Routine follow-up check",
    "statusHistory": [
      {
        "status": "booked",
        "changedBy": "678791a2c4b8e10012ab0099",
        "changedAt": "2026-01-15T04:12:00.000Z"
      }
    ],
    "reminder": {
      "channel": "in_app",
      "scheduledFor": "2026-01-19T01:00:00.000Z",
      "status": "pending"
    },
    "createdAt": "2026-01-15T04:12:00.000Z",
    "updatedAt": "2026-01-15T04:12:00.000Z"
  }
}
```

#### Sample Conflict Response — `409 Conflict`

```json
{
  "success": false,
  "error": {
    "code": "SLOT_ALREADY_BOOKED",
    "message": "The selected time slot is no longer available. Please choose another slot."
  }
}
```

### 4.4 Core 03 — Reschedule & Cancel

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `PATCH` | `/appointments/:id/reschedule` | `patient` (own), `receptionist` | Move appointment atomically to `newSlotId` and release the previous slot back to `available`. Body: `{ "newSlotId": "...", "reason": "..." }`. |
| `PATCH` | `/appointments/:id/cancel` | `patient` (own), `receptionist`, `clinician` (assigned) | Cancel appointment, append to `statusHistory`, and atomically release the slot back to `available`. Patients may cancel `booked`; receptionist and assigned clinician may cancel `booked` or `checked_in`. Body: `{ "reason": "..." }`. |

#### 4.4.1 Staff Read Endpoints (Receptionist Lookup)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/appointments` | `receptionist` | List and filter all appointments. Query params: `status`, `clinicianId`, `patientId`, `from`, `to`, `page`, `limit` (`1..100`). Returns `Appointment[]` + `meta`, attaching lightweight `patient: { id, fullName, email }` and `clinician: { id, fullName, specialty, department }` summaries, omitting `notes`. |
| `GET` | `/patients` | `receptionist` | Search fictional patient profiles for booking on behalf of a patient. Query params: `search` (max `100`, regex-escaped), `page`, `limit` (`1..100`). Returns `{ id, fullName, email, phone? }[]` + `meta`. |

### 4.5 Core 04 — Reception Queue & Check-in

> Reuse the existing `Patient` model (`backend/src/models/Patient.js`, added in Core 02–03 / PR #14).

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/queue/check-in` | `receptionist` | Check in a `booked` appointment, update appointment status to `checked_in`, and issue a queue ticket. |
| `GET` | `/queue` | `receptionist`, `clinician` | List active queue entries. Query params: `date` (`YYYY-MM-DD`), `clinicianId`, `status`, `page`, `limit`. Clinicians are scoped to their own queue server-side. Returns `Queue[]` + `meta`; queue items include optional lightweight `patient: { id, fullName }` and `clinician: { id, fullName, specialty, department }` summaries alongside the existing fields. |
| `PATCH` | `/queue/:id/status` | `receptionist`, `clinician` (assigned) | Advance queue status with strict body `{ "status": "called" }`. Allowed transitions: `waiting -> called -> in_consultation -> completed`, and `waiting \| called \| in_consultation -> skipped`. Marking `completed` also updates the linked `Appointment.status` to `completed`. |

**Queue implementation rules:**
- `queueDate` (`"YYYY-MM-DD"`) is derived using the fixed clinic offset `CLINIC_UTC_OFFSET_MINUTES`.
- Ticket numbers (e.g., `"A-001"`, unique per `{ queueDate, ticketNumber }`) must be generated in a concurrency-safe manner (e.g., atomic counter or retry on duplicate key).
- Status changes are guarded by the ticket's current status within a transaction; invalid or concurrent conflicting moves return `409 INVALID_STATE_TRANSITION`.
- Calling sets `calledAt`; completion sets `completedAt`. Every status change sets `handledBy` to the authenticated staff user.
- Completing a ticket atomically completes its `checked_in` appointment and appends appointment history. If that appointment is no longer `checked_in`, the ticket update rolls back. The used slot remains `booked`.
- `completed` and `skipped` tickets are final. Skipping a ticket leaves its appointment `checked_in`; it cannot be checked in again and staff may cancel it separately.
- Cancelling a `checked_in` appointment transitions its linked `Queue` ticket to `skipped` in the same transaction.
- Every appointment cancellation also changes its `pending` and `failed` `Reminder` records to `cancelled` in that transaction. `sent` records remain unchanged. Missing or already-skipped tickets and absent reminders do not prevent cancellation.
- For compatibility, cancellation sets an existing embedded `reminder.status` to `cancelled`, even when a corresponding delivery record remains `sent`. If the embedded reminder is absent, cancellation leaves it absent.

#### Sample Request — `POST /api/v1/queue/check-in`

```json
{
  "appointmentId": "678791a2c4b8e10012ab3333"
}
```

#### Sample Success Response — `201 Created`

```json
{
  "success": true,
  "message": "Patient checked in and added to queue.",
  "data": {
    "id": "678791a2c4b8e10012ab4444",
    "appointmentId": "678791a2c4b8e10012ab3333",
    "clinicianId": "678791a2c4b8e10012ab1111",
    "queueDate": "2026-01-20",
    "ticketNumber": "A-001",
    "status": "waiting",
    "checkedInAt": "2026-01-20T00:50:12.000Z",
    "calledAt": null,
    "completedAt": null,
    "handledBy": "678791a2c4b8e10012ab0050"
  }
}
```

### 4.6 Core 05 — Appointment Reminders (Sandbox Mode Only)

> Controlled by `REMINDER_PROVIDER_MODE=sandbox`. No real SMS or email providers are invoked in development/demo environments.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/appointments/:id/reminders` | `patient` (own), `receptionist`, `clinician` (assigned) | Returns `Reminder[]` delivery log from the `Reminder` collection, sorted newest-first (`createdAt: -1`). |
| `POST` | `/appointments/:id/reminders` | `receptionist` | Schedule or trigger a simulated sandbox reminder. Body: `{ "channel": "email" \| "sms" \| "in_app", "scheduledFor": "<ISO-8601 UTC>", "sendNow"?: boolean, "note"?: string }`. When `sendNow: true` in sandbox mode, simulates immediate delivery (`status: "sent"`, `sentAt: now`, `attemptCount: 1`). Syncs `Appointment.reminder` to the created summary. |
| `PATCH` | `/reminders/:id` | `receptionist` | Update a reminder (`:id` is `Reminder._id`). Body: `{ "channel"?, "scheduledFor"?, "action"?: "send" \| "retry" \| "cancel", "note"? }`. Updates `Appointment.reminder` if this is the latest reminder for the appointment. |

**Typical errors:** `400 INVALID_ID`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`, `422 VALIDATION_ERROR`.

### 4.7 Core 06 — Role-Restricted Appointment Notes

> **Implementation note (Issue #7):** Core 06 will enable subdocument `_id` on `noteSchema` by removing `{ _id: false }` in `backend/src/models/Appointment.js:86` so each note serializes with a stable `id`.
>
> **Serialized note shape:** `{ id, authorId, authorRole, visibility, content, createdAt }`. Notes are operational/visit coordination notes only — **no medical diagnosis content**.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/appointments/:id/notes` | `clinician` (assigned), `receptionist` (`staff_internal` only) | Returns `Note[]` sorted chronologically (`createdAt: 1`). `receptionist` receives `200` with `staff_internal` notes only (`clinician_only` filtered out). **`patient` and unassigned `clinician` always receive `403 FORBIDDEN`.** |
| `POST` | `/appointments/:id/notes` | `clinician` (assigned), `receptionist` (`staff_internal` only) | Body: `{ "visibility": "clinician_only" \| "staff_internal", "content": "..." }` (`content` trimmed, `1..1000` chars). Returns `201` with the created note. `receptionist` submitting `clinician_only`, any `patient`, and unassigned `clinician` receive `403 FORBIDDEN`. |

#### Sample Response — `GET /api/v1/appointments/:id/notes` (`200 OK`)

```json
{
  "success": true,
  "data": [
    {
      "id": "678791a2c4b8e10012ab5555",
      "authorId": "678791a2c4b8e10012ab0050",
      "authorRole": "receptionist",
      "visibility": "staff_internal",
      "content": "Patient requested confirmation of arrival window at reception.",
      "createdAt": "2026-01-20T00:52:00.000Z"
    }
  ]
}
```

#### Sample Response — `POST /api/v1/appointments/:id/notes` (`201 Created`)

```json
{
  "success": true,
  "message": "Appointment note added.",
  "data": {
    "id": "678791a2c4b8e10012ab5556",
    "authorId": "678791a2c4b8e10012ab1111",
    "authorRole": "clinician",
    "visibility": "clinician_only",
    "content": "Follow-up scheduling preference noted for next month.",
    "createdAt": "2026-01-20T01:28:00.000Z"
  }
}
```

---

## 5. Acceptance-Test Mapping Checklist

Use this checklist across backend integration tests (`backend/tests/`) and frontend QA walkthroughs (Member 5):

| Acceptance Requirement | Contract Verification | Expected Behavior / Status |
| --- | --- | --- |
| **No double-booking under concurrency** | Two simultaneous `POST /appointments` calls for the same `slotId` | Exactly one returns `201` and marks `Slot.status = "booked"`; the other returns `409 SLOT_ALREADY_BOOKED`. Only one active `Appointment` exists for that slot. |
| **Patient record isolation** | Patient A calls `GET /appointments/:id`, `PATCH /appointments/:id/cancel`, or `GET /appointments/:id/reminders` for Patient B's appointment | Returns `403 FORBIDDEN`. `GET /appointments/me` returns only records where `patientId` matches Patient A. |
| **Role-restricted appointment notes** | Patient calls `GET` or `POST /appointments/:id/notes`; Receptionist requests `clinician_only` note | Returns `403 FORBIDDEN`. `notes` array is omitted from all patient-facing `GET /appointments/*` payloads. |
| **Atomic slot release on cancel** | Caller executes `PATCH /appointments/:id/cancel` on a `booked` appointment | Returns `200`, sets `Appointment.status = "cancelled"`, appends `statusHistory`, sets `Slot.status = "available"` and `activeAppointmentId = null`. A subsequent booking for that same `slotId` succeeds (`201`). |
| **Atomic reschedule** | Caller executes `PATCH /appointments/:id/reschedule` to an open `newSlotId` (and to an already-booked slot) | Open target: old slot returns to `"available"`, new slot becomes `"booked"`. Occupied target: returns `409 SLOT_ALREADY_BOOKED` and leaves original appointment & slot unchanged. |
| **Invalid input handling** | Missing required fields, invalid ObjectId, invalid enum, past timestamp, or `endAt <= startAt` | Returns `400 BAD_REQUEST` or `422 VALIDATION_ERROR` with structured `error.details`. Frontend shows field-level accessible error text without clearing valid entries. |
| **Unauthorized access handling** | Missing/expired token on protected route, or wrong role (e.g., patient calling `POST /queue/check-in`) | Missing/invalid token returns `401 UNAUTHORIZED` (frontend prompts sign-in). Wrong role returns `403 FORBIDDEN` (frontend shows permission-denied state, no leaked data). |
| **Network / server failure recovery** | Simulated `500 INTERNAL_ERROR` or offline/timeout response during directory fetch, booking, or check-in | Backend returns safe error envelope (no stack trace). Frontend displays a non-destructive retry banner, preserves form state, and prevents duplicate submission via disabled/loading submit controls. |
| **Check-in & queue flow** | Receptionist checks in a booked appointment (`POST /queue/check-in`), tries checking it in twice, then completes via `PATCH /queue/:id/status` | First check-in returns `201` with unique `ticketNumber`; duplicate check-in returns `409`; advancing to `completed` updates both `Queue` and `Appointment` statuses. |
| **Accessibility (WCAG 2.2)** | All patient and staff flows tested by keyboard only with screen-reader labels | Focus moves logically, errors use `aria-describedby` / live regions, interactive controls have visible focus and accessible names, and color contrast meets AA targets. |
