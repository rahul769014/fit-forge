# IMPLEMENTATION_PLAN.md — Fit Forge

> **Status:** Active Roadmap  
> **Sources of Truth:** [prd.md](../prd.md) · [DESIGN.md](./DESIGN.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE.md](./DATABASE.md) · [API.md](./API.md)

---

## Development Sequence Overview

Fit Forge is built in incremental, verifiable phases. Each phase must pass automated checks before starting the next.

### Phase 1 — Project Inspection & Foundation Setup (`Completed`)
- Inspected `prd.md` and Google Stitch references in `design-preference/`.
- Initialized Git and `.gitignore` (excluding `.env` secrets).
- Scaffolded `frontend/` (React + Vite + Tailwind CSS configured with Stitch design tokens) and `backend/` (Express + `GET /api/health` + error middleware).
- Verified backend tests, server startup, Vite dev server, and production build.

### Phase 1.5 — Requirements Reconciliation & Documentation (`Completed`)
- Reconciled confirmed owner decisions and open placeholders in `prd.md`.
- Created `docs/DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, and `docs/API.md`.

### Phase 2 — Database Models & Authentication (`Current Phase`)
**Goal:** Establish MongoDB Atlas connection, all 6 Mongoose schemas, email-verified authentication, password recovery, and role-based authorization (`member` / `staff`).
1. Enhance `backend/config/db.js` and `backend/config/env.js` for MongoDB connection lifecycle, JWT settings, configurable validation bounds, and optional SMTP settings.
2. Implement Mongoose models matching `docs/DATABASE.md`:
   - `User`, `MembershipPlan`, `Membership`, `Payment`, `CancellationRequest` (with unique partial index for 1 pending per membership), `QRVerificationHistory`.
3. Implement utilities & services:
   - Crypto token hashing (`SHA-256`), custom `AppError`, `email.service.js` (configurable SMTP with safe dev fallback when unconfigured), and manual CLI staff provisioning (`backend/scripts/createStaff.js`).
4. Implement auth & role middleware:
   - `requireAuth` (JWT via `HttpOnly` cookie), `requireVerifiedEmail`, `requireRole(...roles)`, and auth rate limiting.
5. Implement validators, controllers, and routes:
   - `POST /api/auth/register`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/login` (`30d` Remember Me vs browser-session cookie), `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`, `GET /api/member/profile`.
6. Verify with schema validation tests and HTTP integration tests via `node --test`.

*Explicit exclusions in Phase 2:* No Razorpay payment endpoints, no QR/cancellation business endpoints, and no UI pages.

### Phase 3 — Membership Plans, Razorpay Payments & Membership Lifecycle (`Next Phase`)
**Goal:** Implement public plans retrieval, authoritative INR pricing, Razorpay order creation, backend signature + webhook verification, membership activation/early-renewal queuing, and member dashboard/history APIs.
1. Configurable plan seed helper (placeholders for unconfirmed prices/inclusions).
2. `GET /api/plans`, `GET /api/plans/:slug`.
3. `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/cancel-or-fail`, `POST /api/payments/webhook` (raw body), `GET /api/payments/history`.
4. Membership lifecycle service (`syncMemberMembershipStatuses`), `GET /api/memberships/dashboard`, `GET /api/memberships/my-membership`.
5. Automated payment verification, idempotency, and early-renewal stacking tests.

### Phase 4 — Digital QR Verification & Cancellation Workflows
**Goal:** Implement member cancellation submission/withdrawal, minimal protected Staff Verification APIs, QR verification logging, in-page staff notifications, and cancellation email alerts.
1. `POST /api/cancellations`, `GET /api/cancellations/my-requests`, `PATCH /api/cancellations/:id/withdraw`.
2. `POST /api/staff/verify-qr`, `GET /api/staff/verifications`.
3. `GET /api/staff/cancellations`, `PATCH /api/staff/cancellations/:id/approve`, `PATCH /api/staff/cancellations/:id/reject`.
4. Integration tests covering role isolation (`member` vs `staff`), single-pending-cancellation constraint, and end-of-period cancellation rules.

### Phase 5 — Frontend UI Implementation
**Goal:** Build the React + Tailwind UI matching `docs/DESIGN.md` and Google Stitch tokens while keeping unresolved business details as clearly marked placeholders.
1. Shared layout shells, reusable UI components, `AuthContext`, and protected route guards (`member` and `staff`).
2. Public pages (`Home` including informational Trainer/Testimonials placeholders, `About`, `Membership Plans`, `Contact` with placeholder details).
3. Auth flows (`Register`, `VerifyEmail`, shared `Login` with Remember Me, `ForgotPassword`, `ResetPassword`).
4. Member portal (`MemberDashboard`, `MyMembership` + Digital QR card + Cancellation UI, `PaymentHistory`, `Checkout` + Razorpay modal).
5. Minimal protected `StaffVerification` page (QR scanner/input + history + pending cancellation notification & approve/reject section).

### Phase 6 — Integration, Business Content Finalization & Deployment Prep
1. Inject owner-approved gym identity, contact info, INR plan prices/inclusions, GST rules, SMTP credentials, designated staff alert email, and contact form/map decisions.
2. End-to-end testing of all critical user journeys and responsive breakpoints.
3. Production security review and deployment setup.
