# TEAM-14683 — Hospital Appointment (CM-PROJ-013)

> **Status:** Initial repository scaffold & v1 REST API contract complete. Application packages, UI pages, API routes, Mongoose models, and auth logic are **not yet implemented**.

## Objective

Coordinate clinic appointment availability and visit flow for **Patients**, **Receptionists**, and **Clinicians** in a single, reliable web application.

- **In scope:** Clinician discovery, real-time slot availability, booking, rescheduling/cancellation, reception check-in & queue tracking, sandboxed appointment reminders, and role-restricted appointment notes.
- **Out of scope:** Medical diagnosis, clinical triage, prescriptions, or real patient/PHI records. All development and demo data must use **fictional test records only**.

---

## Primary User Journey

```text
Find clinician -> Book -> Check in -> Complete visit
```

1. **Find clinician** — Patient searches/filters the directory by specialty, department, or name.
2. **Book** — Patient views open time slots and books an available slot (atomic lock prevents double-booking).
3. **Check in** — Receptionist checks the patient in on arrival and manages the live clinic queue.
4. **Complete visit** — Clinician views the assigned visit, records role-restricted notes if needed, and marks the visit completed.

---

## Tech Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Frontend | Next.js (App Router) | Role-grouped routes: `(auth)`, `(patient)`, `(receptionist)`, `(clinician)` |
| Backend | Node.js + Express.js | Versioned REST API under `/api/v1` |
| Database | MongoDB (Mongoose) | Satisfies the project spec's "PostgreSQL or equivalent" guideline per the standardized internship stack announcement |
| API Contract | Markdown Spec (`/docs/api-contract.md`) | Enables parallel frontend mocking and backend implementation |

---

## Repository Structure

```text
team-14683-hospital-appointment/
├── .gitignore
├── .env.example
├── README.md
├── docs/
│   └── api-contract.md
├── frontend/
│   ├── .env.example
│   ├── public/.gitkeep
│   └── src/
│       ├── app/
│       │   ├── (auth)/.gitkeep
│       │   ├── (patient)/.gitkeep
│       │   ├── (receptionist)/.gitkeep
│       │   └── (clinician)/.gitkeep
│       ├── components/
│       │   ├── ui/.gitkeep
│       │   └── layout/.gitkeep
│       ├── lib/.gitkeep
│       ├── services/.gitkeep
│       ├── hooks/.gitkeep
│       └── types/.gitkeep
└── backend/
    ├── .env.example
    ├── src/
    │   ├── config/.gitkeep
    │   ├── models/.gitkeep
    │   ├── controllers/.gitkeep
    │   ├── routes/.gitkeep
    │   ├── middleware/.gitkeep
    │   ├── validators/.gitkeep
    │   ├── services/.gitkeep
    │   ├── utils/.gitkeep
    │   └── seeds/.gitkeep
    └── tests/.gitkeep
```

---

## Scope: Core Requirements vs. Stretch Scope

### Core Requirements (01–06)

| ID | Capability | Summary |
| --- | --- | --- |
| **Core 01** | Clinician Directory | Search and filter clinicians by specialty, department, name, and active status. |
| **Core 02** | Availability & Booking | View clinician time slots and book an available slot without double-booking. |
| **Core 03** | Reschedule & Cancel | Atomically reschedule to another open slot or cancel and release the slot back to `available`. |
| **Core 04** | Reception Queue & Check-in | Check patients in, assign ticket numbers, and progress queue statuses through completion. |
| **Core 05** | Appointment Reminders | Schedule/track appointment reminders in sandbox mode only (`REMINDER_PROVIDER_MODE=sandbox`). |
| **Core 06** | Role-Restricted Appointment Notes | Restrict creation and reading of internal notes to authorized staff roles only (`403` for unauthorized access). |

### Stretch Scope (Post-Core / Optional)

- **Waitlist** — Notify/queue patients when a booked slot is cancelled.
- **Clinic holiday calendar** — Block slot generation across clinic-wide holidays and closure dates.
- **Appointment utilization report** — Aggregate slot fill rate, cancellations, and no-show metrics for clinic coordinators.

---

## Git Workflow & 5-Member Branch Map

All feature work happens on dedicated branches created from `dev`. **All Pull Requests target `dev` first.** After integration and QA verification, `dev` is merged into `main`.

| Branch | Owner | Scope |
| --- | --- | --- |
| `main` | Protected | Production-ready / demo branch |
| `dev` | Integration | Shared integration branch — all PRs target `dev` first |
| `feat/auth-rbac` | Member 1 (Team Lead — Luigi Quita) | Architecture, Auth/RBAC, Security, Deployment |
| `feat/backend-booking` | Member 2 | Backend Scheduling, Slots, Booking, Reschedule/Cancel, Seed Data (Core 02–03) |
| `feat/backend-clinic-ops` | Member 3 | Backend Directory, Queue/Check-in, Reminders, Role-Restricted Notes, API Docs (Core 01, 04–06) |
| `feat/frontend-patient` | Member 4 | Frontend Auth, Directory, Booking, Reschedule/Cancel UI + WCAG 2.2 (Core 01–03) |
| `feat/frontend-staff-qa` | Member 5 | Frontend Receptionist & Clinician Dashboards, Acceptance Tests, Screenshots & Walkthrough (Core 04–06) |

### Standard Contribution Flow

1. Pull latest `dev` and branch off it using your assigned branch name above.
2. Commit small, focused changes with clear conventional commit prefixes (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
3. Never commit `.env` files, API keys, credentials, or real personal/patient data.
4. Open a PR into `dev`, ensure contract compliance against [`docs/api-contract.md`](./docs/api-contract.md), and request review from at least one teammate.

---

## Planned Local Setup Instructions

> **Note:** Package manifests (`package.json`) and dependencies are **not installed yet** in this scaffold-only kickoff. Steps marked *(planned)* apply once each workspace adds its packages.

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd team-14683-hospital-appointment
   ```
2. **Switch to the integration branch**
   ```bash
   git checkout dev
   ```
3. **Copy environment templates** (replace placeholders with local sandbox values; never commit real secrets)
   ```bash
   # Backend
   cp backend/.env.example backend/.env

   # Frontend (Next.js reads .env.local automatically)
   cp frontend/.env.example frontend/.env.local
   ```
   *(PowerShell equivalent: `Copy-Item backend/.env.example backend/.env` and `Copy-Item frontend/.env.example frontend/.env.local`.)*
4. **Install dependencies** *(planned — once `package.json` files are added)*
   ```bash
   # Backend
   cd backend && npm install

   # Frontend (in a separate terminal)
   cd frontend && npm install
   ```
5. **Run local dev servers** *(planned)*
   ```bash
   # Backend API (default http://localhost:5000/api/v1)
   cd backend && npm run dev

   # Frontend App (default http://localhost:3000)
   cd frontend && npm run dev
   ```

---

## Engineering & Acceptance References

- **REST API Contract:** [`docs/api-contract.md`](./docs/api-contract.md) — shared source of truth for response envelopes, RBAC, data models, endpoints, and test mapping.
- **OWASP ASVS:** Enforce server-side authorization and ownership checks on every protected route, validate and sanitize all inputs, handle errors without leaking internals, and keep secrets strictly in environment variables (never in source control).
- **WCAG 2.2 (AA target):** Provide explicit accessible labels on all form controls, maintain readable color contrast, support full keyboard navigation and visible focus indicators, and expose clear validation and failure recovery feedback.
- **Data Privacy & Fiction Policy:** Use fictional names, emails, and schedules only. Do not store real patient data or build diagnostic features.
