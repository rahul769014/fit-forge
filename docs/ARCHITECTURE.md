# ARCHITECTURE.md — Fit Forge

> **Status:** Approved Technical Blueprint (Documentation Stage — No application endpoints or DB models implemented yet)  
> **Related Docs:** [prd.md](../prd.md) · [DESIGN.md](./DESIGN.md) · [DATABASE.md](./DATABASE.md) · [API.md](./API.md)

---

## 1. System Overview (MERN Architecture)

Fit Forge is a decoupled full-stack JavaScript (MERN) web application:

- **Frontend (`frontend/`):** React 18 + Vite + Tailwind CSS single-page application (SPA) serving public pages, shared auth screens, the Member Portal, Razorpay Checkout launcher, and the protected Staff Verification workspace.
- **Backend (`backend/`):** Node.js + Express.js REST API responsible for authentication, authorization, authoritative INR pricing, Razorpay order creation & HMAC signature verification, membership lifecycle & QR validation, cancellation workflows, and transactional emails.
- **Database:** MongoDB Atlas accessed exclusively by the backend via Mongoose.
- **External Integrations:**
  - **Razorpay:** One-time INR membership purchases and manual renewals.
  - **Transactional Email Service (`Pending Provider Decision`):** Email verification, password reset links, member cancellation emails, and designated staff cancellation alert emails.

```text
[React + Vite + Tailwind UI]
   │  HTTPS (JSON + HTTP-only Auth Cookie)
   ▼
[Express.js REST API] ──▶ [Razorpay API & Signature/Webhook Verification]
   │                  ──▶ [Email Service (Verification / Reset / Cancellation)]
   ▼
[MongoDB Atlas (Mongoose)]
```

---

## 2. Frontend vs. Backend Responsibilities

| Concern | Frontend Responsibility | Backend Responsibility |
|---|---|---|
| **Pricing & Totals** | Display plans/prices fetched from API | Authoritative source of truth (`MembershipPlan.priceInPaise`) |
| **Auth & Sessions** | Render forms, route guards, role redirects | Hash passwords, verify email, sign JWT, set `HttpOnly` cookie (30d vs session) |
| **Authorization** | Hide/redirect unauthorized UI views | Enforce `requireAuth`, `requireVerifiedEmail`, `requireRole`, and ownership checks on every protected route |
| **Payments** | Open Razorpay Checkout modal with server `orderId` | Create Razorpay order, verify HMAC signature & webhook idempotently, activate/queue membership |
| **QR Verification** | Render member QR card; capture/submit token in Staff UI | Validate QR token against live membership status & dates; log `QRVerificationHistory` |
| **Cancellations** | Submit/withdraw form; staff approve/reject UI & notification badge | Enforce 1-pending-per-membership rule, update membership/request status, send emails |

---

## 3. Application Folder Structure

Reflects the Phase 1 foundation already created in the repository, plus planned modules for subsequent phases:

```text
Fit Forge/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/                 # Approved local gym images (replacing Stitch external URLs)
│   │   ├── components/
│   │   │   ├── common/             # ProtectedRoute, RoleRoute, AlertBanner, EmptyState, Skeleton
│   │   │   ├── layout/             # PublicLayout, AuthLayout, PortalLayout, StaffLayout
│   │   │   └── ui/                 # Button, Card, Badge, Input, Table, QRCard
│   │   ├── context/                # AuthContext (user, role, loading, logout)
│   │   ├── hooks/                  # useAuth, useApi, etc.
│   │   ├── pages/
│   │   │   ├── Home/
│   │   │   ├── About/
│   │   │   ├── Membership/         # MembershipPlans + Checkout
│   │   │   ├── Contact/
│   │   │   ├── Auth/               # Login, Register, VerifyEmail, ForgotPassword, ResetPassword
│   │   │   ├── Dashboard/          # MemberDashboard, MyMembership, PaymentHistory
│   │   │   └── Staff/              # StaffVerification (minimal protected staff page; planned)
│   │   ├── routes/                 # AppRouter with public, member, and staff guards
│   │   ├── services/               # Fetch/Axios API client modules
│   │   ├── utils/                  # INR formatting, date display helpers
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── backend/
│   ├── config/                     # env.js, db.js, razorpay.js (planned), mailer.js (planned)
│   ├── controllers/                # Route handlers per domain
│   ├── middleware/                 # errorHandler.js, auth.middleware.js, rateLimiter.js
│   ├── models/                     # Mongoose schemas (User, MembershipPlan, Membership, Payment, CancellationRequest, QRVerificationHistory)
│   ├── routes/                     # Express routers mounted under /api/*
│   ├── services/                   # razorpay.service.js, membership.service.js, email.service.js, qr.service.js
│   ├── tests/                      # node --test integration/unit suites
│   ├── utils/                      # crypto token helpers, duration/date calculators, custom AppError
│   ├── validators/                 # Request payload validation schemas
│   ├── .env.example
│   ├── app.js
│   ├── server.js
│   └── package.json
├── design-preference/              # Google Stitch reference exports (read-only reference)
├── docs/                           # DESIGN.md, ARCHITECTURE.md, DATABASE.md, API.md
├── prd.md
├── .gitignore
└── README.md
```

---

## 4. Authentication, Roles & Authorization

### 4.1 Token & Cookie Strategy (Supporting Remember Me)
- **Mechanism:** Signed JWT stored in an **`HttpOnly` cookie** (`fitforge_token`), preventing XSS JavaScript access to tokens.
- **Cookie Flags:**
  - `httpOnly: true`
  - `secure: env.nodeEnv === 'production'`
  - `sameSite: 'lax'` (or `'none'` with `secure: true` if frontend and backend are hosted on separate domains—finalized with hosting decision)
- **Remember Me Behavior (Confirmed):**
  - **Checked (`rememberMe: true`):** Cookie `maxAge = 30 * 24 * 60 * 60 * 1000` (`30 days`) and JWT `expiresIn = '30d'`.
  - **Unchecked (`rememberMe: false`):** Omit `maxAge` and `expires` on the cookie so the browser deletes it when the **browser session** ends (JWT `expiresIn = '24h'` as a server-side cap).
- **Logout:** Clears `fitforge_token` cookie with matching attributes.

### 4.2 Registration & Required Email Verification
1. Visitor submits `POST /api/auth/register`.
2. Backend hashes password (e.g., `bcryptjs` with cost factor 10–12), creates `User` with `role: 'member'` (hardcoded; client cannot pass `role`) and `isEmailVerified: false`.
3. Backend generates a cryptographically random **6-digit numeric OTP**, stores its **HMAC-SHA256 hash** + expiry (`5 minutes`) on the user record, and sends the OTP via email (or logs it to the backend terminal in `development` mode when SMTP is unconfigured).
4. User submits `{ email, otp }` on `/verify-email` → frontend calls `POST /api/auth/verify-email` → backend checks expiry and retry limit (max 5 failed attempts), matches the HMAC-SHA256 OTP hash with timing-safe comparison, sets `isEmailVerified: true`, and clears the OTP hash, expiry, and attempt counter (single-use).
5. Unverified users cannot log in to protected portals (`403 EMAIL_NOT_VERIFIED`) and can request a rate-limited resend (`POST /api/auth/resend-verification`).

### 4.3 Password Recovery (Forgot / Reset Password)
1. User submits email to `POST /api/auth/forgot-password` → backend always returns `200` generic success to prevent account enumeration.
2. If user exists, backend generates a 32-byte random reset token, stores its **SHA-256 hash** and short expiry (`15–30 minutes`), and emails `/reset-password?token=...`.
3. User submits new password + token to `POST /api/auth/reset-password` → backend validates token hash & expiry, updates `passwordHash`, and immediately deletes the reset token (**single-use**).

### 4.4 Shared Login & Role-Based Access (`member` vs `staff`)
- Single login endpoint (`POST /api/auth/login`) and shared `/login` UI.
- **Staff Account Provisioning:** Staff users (`role: 'staff'`, `isEmailVerified: true`) are **created manually by the system owner** (via a secure seed/CLI admin script against MongoDB Atlas). No public staff registration route exists.
- **Middleware Chain:**
  1. `requireAuth` — verifies JWT cookie, loads active user from DB, attaches `req.user`.
  2. `requireVerifiedEmail` — ensures `req.user.isEmailVerified === true`.
  3. `requireRole(...allowedRoles)` — enforces `member` for member portal/checkout/cancellation-submit routes and `staff` for `/api/staff/*` routes.

---

## 5. Razorpay Payment Flow (One-Time & Manual Renewal)

```text
Member (Frontend)           Backend API (/api/payments)           Razorpay              MongoDB
     │                                  │                            │                     │
     │── POST /create-order {planId} ──▶│                            │                     │
     │                                  │── Lookup plan price (INR) ─┼────────────────────▶│
     │                                  │── Check active/queued rules│                     │
     │                                  │── orders.create(amount) ──▶│                     │
     │                                  │◀─ razorpayOrderId ─────────│                     │
     │                                  │── Save Payment(created) ───┼────────────────────▶│
     │◀─ { orderId, amount, keyId } ────│                            │                     │
     │                                  │                            │                     │
     │── Open Razorpay Checkout Modal ──┼───────────────────────────▶│                     │
     │◀─ { orderId, paymentId, sig } ───┼────────────────────────────│                     │
     │                                  │                            │                     │
     │── POST /verify {ids + sig} ─────▶│                            │                     │
     │                                  │── Verify HMAC-SHA256 sig   │                     │
     │                                  │── Idempotent lock check ───┼────────────────────▶│
     │                                  │── Mark Payment(paid) ──────┼────────────────────▶│
     │                                  │── Activate or Queue Mbrship┼────────────────────▶│
     │◀─ 200 { payment, membership } ───│                            │                     │
```

- **Signature Verification:** `crypto.createHmac('sha256', RAZORPAY_KEY_SECRET).update(orderId + '|' + paymentId).digest('hex')` compared via `crypto.timingSafeEqual`.
- **Idempotency:** Payment verification and webhook handlers check if `Payment.status === 'paid'` and `Payment.membershipId` is already linked; repeated verify calls or duplicate Razorpay webhook deliveries return `200` without creating duplicate memberships.
- **Dismiss / Failure Reporting:** If the user closes Razorpay Checkout or payment fails client-side, frontend calls `POST /api/payments/cancel-or-fail` (scoped to the user's `created`/`pending` order) so Payment History accurately records `cancelled` or `failed` without ever marking it `paid` or activating a membership.
- **Webhook (`POST /api/payments/webhook`):** Mounted with `express.raw({ type: 'application/json' })` **before** `express.json()` so raw body HMAC verification against `RAZORPAY_WEBHOOK_SECRET` is exact. Handles `payment.captured` (reconciling delayed UPI/netbanking payments) and `payment.failed`.

---

## 6. Membership Lifecycle & Early Renewal

- **Durations (Confirmed):** `1 month` (`Monthly`), `6 months` (`Half-Yearly`), `1 year` (`Yearly`), billed in **INR (`₹`)** at the **current plan price at purchase time**.
- **Activation & Stacking Rules:**
  - If the member has **no current `active` or `cancelled_at_period_end` membership**:
    - New `Membership` is created with `status: 'active'`, `startDate = verificationTime`, `endDate = addMonths(startDate, durationMonths)`.
  - If the member **already has an `active` or `cancelled_at_period_end` membership** (early manual renewal):
    - Determine the latest `endDate` across existing `active`, `cancelled_at_period_end`, and `queued` memberships for that member.
    - New `Membership` is created with `status: 'queued'`, `startDate = latestEndDate`, `endDate = addMonths(startDate, durationMonths)`.
- **State Reconciliation:** A lightweight helper (`syncMemberMembershipStatuses(userId)`) runs on dashboard/membership/QR reads (and can be backed by a periodic job if desired):
  - Any `active` or `cancelled_at_period_end` membership with `endDate <= now` transitions to `expired`.
  - Any `queued` membership with `startDate <= now && endDate > now` promotes to `active` and ensures a valid `qrToken` is active.

---

## 7. Digital Membership Card & QR Verification Flow

1. When a membership is created as `active` or `queued`, the backend generates a unique high-entropy `qrToken` (e.g., `ff_qr_` + 24 random hex/base64url bytes).
2. On **My Membership** (`/dashboard/membership`), when a membership is currently valid (`active` or `cancelled_at_period_end` before `endDate`), the frontend renders a QR code encoding the verification token (using a lightweight client QR library such as `qrcode.react` when implemented).
3. On **Staff Verification** (`/staff/verify`), staff scans the QR code (via camera scanner or manual token entry) → calls `POST /api/staff/verify-qr`.
4. Backend normalizes status (`syncMemberMembershipStatuses`), evaluates validity:
   - `valid`: Membership exists, status is `active` or `cancelled_at_period_end`, and `now < endDate`.
   - `expired`: Membership found, `endDate <= now` or status is `expired`.
   - `invalid`: Membership is `queued` (not yet started) or `pending`.
   - `not_found`: Token does not match any membership.
5. Every scan records a document in `QRVerificationHistory` (`membershipId`, `userId`, `verifiedBy`, `result`, `scannedAt`).

---

## 8. Membership Cancellation & Email Notification Flow

1. **Submit Request (`POST /api/cancellations`):**
   - Member must own an `active` membership (`cancelled_at_period_end` or `expired` memberships cannot submit).
   - Backend checks there is **no existing `pending` cancellation request** for that membership (backed by a MongoDB partial unique index).
   - Creates `CancellationRequest` (`status: 'pending'`, `staffNotificationStatus: 'unread'`).
   - Sends **Cancellation Submitted** email to the member and **Staff Alert** email to `STAFF_NOTIFICATION_EMAIL`.
2. **Withdraw Request (`PATCH /api/cancellations/:id/withdraw`):**
   - Only the owning member can withdraw while `status === 'pending'`.
   - Updates `status: 'withdrawn'` and clears `staffNotificationStatus: 'resolved'` so staff notifications update automatically.
3. **Staff Review (`PATCH /api/staff/cancellations/:id/approve` & `.../reject`):**
   - Accessible only to `staff`.
   - **Approve:** Sets `CancellationRequest.status = 'approved'`, `reviewedBy`, `reviewedAt`, `effectiveEndDate = membership.endDate`, `staffNotificationStatus = 'resolved'`; updates `Membership.status = 'cancelled_at_period_end'` (access stays active until `endDate`). Sends **Cancellation Approved** email to member.
   - **Reject:** Sets `CancellationRequest.status = 'rejected'`, `reviewedBy`, `reviewedAt`, `staffNotificationStatus = 'resolved'`; membership stays `active`. Sends **Cancellation Rejected** email to member.
4. **In-Page Staff Notification:** `/staff/verify` fetches `GET /api/staff/cancellations?status=pending` (and notification count); approving or rejecting immediately refreshes/updates the notification state so resolved items disappear from pending alerts automatically.

---

## 9. Environment Configuration

- **Currently in [frontend/.env.example](../frontend/.env.example):**
  - `VITE_API_BASE_URL`
  - `VITE_RAZORPAY_KEY_ID`
- **Currently in [backend/.env.example](../backend/.env.example):**
  - `NODE_ENV`, `PORT`, `MONGODB_URI`, `CLIENT_URL`, `JWT_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- **Additional Backend Variables to Add in Auth/Email Phases:**
  - `JWT_EXPIRES_SESSION=24h` / `JWT_EXPIRES_REMEMBER=30d`
  - `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` (pending provider confirmation)
  - `STAFF_NOTIFICATION_EMAIL` (one designated staff email address — pending owner confirmation)
  - `APP_BASE_URL` (used for building email verification & password reset links, e.g., `http://localhost:5173`)

---

## 10. Security Considerations

- **No Client Trust:** Prices, durations, currency (`INR`), user IDs, roles, payment verification status, and membership dates are exclusively derived on the server.
- **Token & OTP Security:** 6-digit email verification OTPs are stored **HMAC-SHA256 hashed** with 5-minute expiration, 5-attempt lockout, resend cooldowns, and single-use invalidation; password reset tokens are stored **SHA-256 hashed** in MongoDB with strict expiration and single-use invalidation.
- **Rate Limiting:** Apply `express-rate-limit` to `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, `/api/auth/resend-verification`, and `/api/payments/*`.
- **Headers & CORS:** `helmet()` security headers + strict `cors({ origin: env.clientUrl, credentials: true })`.
- **Safe Logging & Errors:** Never log `MONGODB_URI`, `JWT_SECRET`, Razorpay secrets, password hashes, or reset tokens; omit stack traces in production.
