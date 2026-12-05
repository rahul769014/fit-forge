# API.md — Fit Forge

> **Status:** Implemented REST API Specification (Synced with `backend/routes/` & `backend/tests/`)  
> **Base Path:** `/api` (Frontend `VITE_API_BASE_URL=http://localhost:5000/api`)  
> **Related Docs:** [prd.md](../prd.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE.md](./DATABASE.md)

---

## 1. Conventions & Security

- **Authentication:** `HttpOnly` cookie `fitforge_token` containing a signed JWT.
  - `rememberMe: true` → cookie persists for **30 days**.
  - `rememberMe: false` → **browser-session** cookie.
- **Standard Response Format:**
  - Success: `{ "success": true, "message": "...", "data": { ... } }`
  - Error: `{ "success": false, "code": "ERROR_CODE", "message": "Human-readable error" }`
- **Common Error Codes:** `400` Validation Error, `401` Unauthenticated / Expired Session, `403` Forbidden / Wrong Role / Email Not Verified, `404` Not Found, `409` Duplicate Conflict (e.g., email exists or pending cancellation already exists), `429` Rate Limit Exceeded.

---

## 2. Health Check

### `GET /api/health`
- **Purpose:** Verify backend server status, database connectivity, deployed commit, and redacted transactional email diagnostics.
- **Auth:** Public (`None`).
- **Response (`200`):**
  ```json
  {
    "status": "ok",
    "service": "fit-forge-api",
    "environment": "production",
    "database": "connected",
    "timestamp": "...",
    "commit": "8f36594",
    "email": {
      "provider": "brevo_api",
      "brevoApiKeySet": true,
      "smtpConfigured": false,
      "smtpHost": null,
      "smtpPort": null,
      "emailFromSet": true,
      "sender": "ra***@gmail.com",
      "staffNotificationEmailSet": false,
      "lastSuccessAt": null,
      "lastError": null
    }
  }
  ```
  *(API keys, SMTP passwords, full email addresses, and 6-digit codes are redacted from `email.lastError` and capped at 300 characters.)*

---

## 3. Authentication Endpoints (`/api/auth`)

### `POST /api/auth/register`
- **Purpose:** Register a new `member` account, hash password, store hashed 6-digit verification OTP (`5`-minute expiry), and email the OTP. Never returns OTP in response.
- **Auth / Role:** Public (Visitor). Rate-limited.
- **Request Body:** `{ "fullName": "string", "email": "string", "password": "string" }` *(additional fields & password min length pending decision)*.
- **Response (`201`):** `{ "success": true, "message": "We have sent a verification code to your email address.", "data": { "email": "...", "expiresInSeconds": 300, "resendCooldownSeconds": 30 } }`
- **Errors:** `400` validation error, `409` duplicate email, `502` `EMAIL_DELIVERY_FAILED` (rolls back user if Brevo HTTPS API or configured SMTP fails).

### `POST /api/auth/verify-email`
- **Purpose:** Verify a user's email address using the single-use 6-digit OTP sent to their email (max 5 incorrect attempts before invalidation).
- **Auth / Role:** Public (Visitor). Rate-limited (`otpVerifyRateLimiter`).
- **Request Body:** `{ "email": "string", "otp": "6-digit string" }`
- **Response (`200`):** `{ "success": true, "message": "Email verified successfully. You can now log in." }`
- **Errors:** `400` `INVALID_OTP` / `INVALID_OR_EXPIRED_OTP`, `429` `OTP_MAX_ATTEMPTS_EXCEEDED`.

### `POST /api/auth/resend-verification`
- **Purpose:** Generate a fresh 6-digit OTP (invalidating any previous OTP and resetting attempt count) for an unverified account. Enforces `30`-second per-account resend cooldown + route rate limit.
- **Auth / Role:** Public (Visitor). Rate-limited (`otpResendRateLimiter`).
- **Request Body:** `{ "email": "string" }`
- **Response (`200`):** `{ "success": true, "message": "...", "data": { "expiresInSeconds": 300, "resendCooldownSeconds": 30 } }`
- **Errors:** `429` `OTP_RESEND_COOLDOWN`, `502` `EMAIL_DELIVERY_FAILED`.

### `POST /api/auth/login`
- **Purpose:** Shared login for `member` and `staff` users; sets `fitforge_token` cookie for 30 days (`rememberMe: true`) or browser session (`rememberMe: false`).
- **Auth / Role:** Public (Visitor). Rate-limited.
- **Request Body:** `{ "email": "string", "password": "string", "rememberMe": false }`
- **Response (`200`):** `{ "success": true, "data": { "user": { "id": "...", "fullName": "...", "email": "...", "role": "member" | "staff", "isEmailVerified": true } } }`
- **Errors:** `401` invalid credentials, `403` `EMAIL_NOT_VERIFIED` or inactive account.

### `POST /api/auth/logout`
- **Purpose:** Clear `fitforge_token` cookie and end the session.
- **Auth / Role:** Authenticated (`member` or `staff`).
- **Response (`200`):** `{ "success": true, "message": "Logged out successfully." }`

### `POST /api/auth/forgot-password`
- **Purpose:** Generate a single-use, time-limited password reset token and email the reset link.
- **Auth / Role:** Public (Visitor). Rate-limited.
- **Request Body:** `{ "email": "string" }`
- **Response (`200`):** Generic safe message `{ "success": true, "message": "If an account exists for this email, a reset link has been sent." }`

### `POST /api/auth/reset-password`
- **Purpose:** Validate single-use reset token, update password hash, and invalidate reset token.
- **Auth / Role:** Public (Visitor).
- **Request Body:** `{ "token": "string", "newPassword": "string" }`
- **Response (`200`):** `{ "success": true, "message": "Password reset successfully. Please log in." }`
- **Errors:** `400` invalid, expired, or already-used token.

### `GET /api/auth/me`
- **Purpose:** Return currently authenticated user profile and role for frontend session hydration.
- **Auth / Role:** Authenticated (`member` or `staff`).
- **Response (`200`):** `{ "success": true, "data": { "user": { "id": "...", "fullName": "...", "email": "...", "role": "member" | "staff", "isEmailVerified": true } } }`

---

## 4. Member Profile Endpoints (`/api/member`)

### `GET /api/member/profile`
- **Purpose:** Retrieve authenticated member's account profile details.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Response (`200`):** `{ "success": true, "data": { "id": "...", "fullName": "...", "email": "...", "phone": "...", "profilePhoto": "...", "role": "member", "isEmailVerified": true, "createdAt": "..." } }`

### `PATCH /api/member/profile`
- **Purpose:** Update editable member profile fields (`fullName`, `phone`, `profilePhoto`). `email`, `id`, and `role` remain strictly read-only.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Body:** `{ "fullName": "...", "phone": "+91 98765 43210", "profilePhoto": "data:image/jpeg;base64,..." }`
- **Response (`200`):** `{ "success": true, "message": "Profile updated successfully.", "data": { "id": "...", "fullName": "...", "email": "...", "phone": "...", "profilePhoto": "...", "role": "member", "isEmailVerified": true, "createdAt": "..." } }`
- **Errors:** `400 VALIDATION_ERROR` on invalid full name, invalid phone number, or invalid/oversized profile photo.

---

## 5. Membership Plans Endpoints (`/api/plans`)

### `GET /api/plans`
- **Purpose:** List active membership plans (`1 month`, `6 months`, `1 year`) with authoritative INR (`₹`) pricing and approved inclusions.
- **Auth / Role:** Public.
- **Response (`200`):** `{ "success": true, "data": { "plans": [ { "id": "...", "name": "...", "slug": "monthly", "durationMonths": 1, "durationLabel": "1 Month", "currency": "INR", "priceInPaise": 0, "description": "...", "inclusions": [], "isRecommended": false } ] } }`

### `GET /api/plans/:slug`
- **Purpose:** Retrieve a single active membership plan by slug (`monthly`, `half-yearly`, `yearly`).
- **Auth / Role:** Public.
- **Response (`200`):** `{ "success": true, "data": { "plan": { ... } } }`
- **Errors:** `404` plan not found or inactive.

---

## 6. Payments & Razorpay Endpoints (`/api/payments`)

### `POST /api/payments/create-order`
- **Purpose:** Look up authoritative plan price from MongoDB, create a Razorpay order in INR, and save a `Payment(status: 'created')` record. Supports both initial purchase and early manual renewal.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Request Body:** `{ "planId": "ObjectId" }` *(client never sends price or currency)*.
- **Response (`201`):** `{ "success": true, "data": { "paymentId": "...", "orderId": "order_...", "amountInPaise": 0, "currency": "INR", "isRenewal": false, "keyId": "rzp_...", "plan": { "name": "...", "durationLabel": "..." } } }`

### `POST /api/payments/verify`
- **Purpose:** Verify Razorpay payment HMAC-SHA256 signature (`orderId|paymentId`) on the backend, mark `Payment` as `paid`, and idempotently activate (or queue if early renewal) the `Membership` with a generated `qrToken`.
- **Auth / Role:** Authenticated, Verified Email, Role: `member` (must own the `Payment` order).
- **Request Body:** `{ "razorpay_order_id": "string", "razorpay_payment_id": "string", "razorpay_signature": "string" }`
- **Response (`200`):** `{ "success": true, "message": "Payment verified and membership activated.", "data": { "payment": { "id": "...", "status": "paid", "amountInPaise": 0 }, "membership": { "id": "...", "status": "active" | "queued", "startDate": "...", "endDate": "..." } } }`
- **Errors:** `400` signature verification failed (marks payment `failed`, never activates membership), `404` order not found for user.

### `POST /api/payments/cancel-or-fail`
- **Purpose:** Record when the member dismisses/cancels Razorpay Checkout or receives a client gateway failure, updating an owned `created`/`pending` payment to `cancelled` or `failed`. Never marks `paid` or creates a membership.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Request Body:** `{ "razorpayOrderId": "string", "outcome": "cancelled" | "failed", "reason": "string (optional)" }`
- **Response (`200`):** `{ "success": true, "data": { "paymentId": "...", "status": "cancelled" | "failed" } }`

### `POST /api/payments/webhook`
- **Purpose:** Server-to-server Razorpay webhook endpoint verifying `X-Razorpay-Signature` against raw request body (`RAZORPAY_WEBHOOK_SECRET`) to reconcile `payment.captured` and `payment.failed` idempotently.
- **Auth / Role:** Public webhook (verified strictly via Razorpay HMAC signature).
- **Response (`200`):** `{ "received": true }`
- **Errors:** `400` invalid webhook signature.

### `GET /api/payments/history`
- **Purpose:** Retrieve only the authenticated member's own payment records, newest first.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Response (`200`):** `{ "success": true, "data": { "payments": [ { "id": "...", "razorpayOrderId": "...", "razorpayPaymentId": "...", "planName": "...", "amountInPaise": 0, "currency": "INR", "status": "paid" | "pending" | "failed" | "cancelled" | "refunded", "isRenewal": false, "createdAt": "..." } ] } }`

---

## 7. Membership Details, Renewal & Digital QR Card (`/api/memberships`)

*(All endpoints reconcile expired/queued statuses on read via `syncMemberMembershipStatuses(userId)`.)*

### `GET /api/memberships/dashboard`
- **Purpose:** Provide Member Dashboard summary: current membership (`active` / `cancelled_at_period_end` / `expired` / `null`), queued upcoming renewal (if any), active cancellation request state, and recent payments.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Response (`200`):** `{ "success": true, "data": { "currentMembership": { ... } | null, "queuedMembership": { ... } | null, "cancellationRequest": { ... } | null, "recentPayments": [ ... ] } }`

### `GET /api/memberships/my-membership`
- **Purpose:** Provide full membership details, digital QR card token (when currently valid), queued renewal details, cancellation request state, and past membership records.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Response (`200`):** `{ "success": true, "data": { "currentMembership": { "id": "...", "planName": "...", "durationLabel": "...", "status": "...", "startDate": "...", "endDate": "...", "qrToken": "ff_qr_..." }, "queuedMembership": { ... } | null, "cancellationRequest": { ... } | null, "previousMemberships": [ ... ] } }`

---

## 8. Cancellation Request Endpoints (`/api/cancellations`)

### `POST /api/cancellations`
- **Purpose:** Submit a cancellation request for the member's own `active` membership (enforces max 1 pending request per membership). Sends **cancellation submitted** email to member and alert email to designated staff email, and creates an unread in-page staff notification.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Request Body:** `{ "membershipId": "ObjectId", "reason": "string (optional)" }`
- **Response (`201`):** `{ "success": true, "message": "Cancellation request submitted.", "data": { "cancellationRequest": { "id": "...", "status": "pending", "createdAt": "..." } } }`
- **Errors:** `400` membership not eligible (`expired`, `queued`, already `cancelled_at_period_end`), `409` pending cancellation request already exists for this membership.

### `GET /api/cancellations/my-requests`
- **Purpose:** List the authenticated member's own cancellation requests.
- **Auth / Role:** Authenticated, Verified Email, Role: `member`.
- **Response (`200`):** `{ "success": true, "data": { "requests": [ ... ] } }`

### `PATCH /api/cancellations/:id/withdraw`
- **Purpose:** Withdraw a `pending` cancellation request owned by the member and automatically mark the staff notification as resolved.
- **Auth / Role:** Authenticated, Verified Email, Role: `member` (owner only).
- **Response (`200`):** `{ "success": true, "message": "Cancellation request withdrawn.", "data": { "cancellationRequest": { "id": "...", "status": "withdrawn" } } }`
- **Errors:** `400` request is no longer `pending`, `403` not owner, `404` not found.

---

## 9. Staff Verification & Cancellation Management (`/api/staff`)

*(All endpoints strictly require `role === 'staff'`; `member` tokens receive `403 Forbidden`.)*

### `POST /api/staff/verify-qr`
- **Purpose:** Verify a member's QR token against live membership status & dates and log an entry in `QRVerificationHistory`.
- **Auth / Role:** Authenticated, Verified Email, Role: `staff`.
- **Request Body:** `{ "qrToken": "string" }`
- **Response (`200`):** `{ "success": true, "data": { "result": "valid" | "expired" | "invalid" | "not_found", "message": "...", "member": { "fullName": "...", "email": "..." } | null, "membership": { "planName": "...", "status": "...", "startDate": "...", "endDate": "..." } | null, "scannedAt": "..." } }`

### `GET /api/staff/verifications`
- **Purpose:** Retrieve recent QR verification history records for the Staff Verification page.
- **Auth / Role:** Authenticated, Verified Email, Role: `staff`.
- **Query Params:** `?limit=20`
- **Response (`200`):** `{ "success": true, "data": { "verifications": [ ... ] } }`

### `GET /api/staff/cancellations`
- **Purpose:** Retrieve cancellation requests and unread in-page notification count for the minimal cancellation management section inside Staff Verification.
- **Auth / Role:** Authenticated, Verified Email, Role: `staff`.
- **Query Params:** `?status=pending` (optional filter).
- **Response (`200`):** `{ "success": true, "data": { "unreadNotificationCount": 0, "requests": [ { "id": "...", "status": "pending", "reason": "...", "member": { "fullName": "...", "email": "..." }, "membership": { "planName": "...", "endDate": "..." }, "createdAt": "..." } ] } }`

### `PATCH /api/staff/cancellations/:id/approve`
- **Purpose:** Approve a `pending` cancellation request. Sets `Membership.status = 'cancelled_at_period_end'` (effective at end of paid period `endDate`), updates `staffNotificationStatus = 'resolved'` (auto-updating in-page alerts), and sends **cancellation approved** email to the member.
- **Auth / Role:** Authenticated, Verified Email, Role: `staff`.
- **Request Body:** `{ "staffNotes": "string (optional)" }`
- **Response (`200`):** `{ "success": true, "message": "Cancellation approved. Membership remains active until end of paid period.", "data": { "cancellationRequest": { ... }, "unreadNotificationCount": 0 } }`

### `PATCH /api/staff/cancellations/:id/reject`
- **Purpose:** Reject a `pending` cancellation request. Keeps membership `active`, updates `staffNotificationStatus = 'resolved'` (auto-updating in-page alerts), and sends **cancellation rejected** email to the member.
- **Auth / Role:** Authenticated, Verified Email, Role: `staff`.
- **Request Body:** `{ "staffNotes": "string (optional)" }`
- **Response (`200`):** `{ "success": true, "message": "Cancellation request rejected.", "data": { "cancellationRequest": { ... }, "unreadNotificationCount": 0 } }`

---

## 10. Backend Email Operations Summary

Triggered internally by backend services (`backend/services/email.service.js`, never exposed as public unauthenticated mail-relay endpoints):
1. **Verification Email** (`POST /api/auth/register`, `POST /api/auth/resend-verification`)
2. **Password Reset Email** (`POST /api/auth/forgot-password`)
3. **Cancellation Submitted Email (Member)** (`POST /api/cancellations`)
4. **Cancellation Alert Email (One Designated Staff Email)** (`POST /api/cancellations`)
5. **Cancellation Approved / Rejected Email (Member)** (`PATCH /api/staff/cancellations/:id/approve` | `.../reject`)

*(Note: A public `POST /api/contact` endpoint is **Pending Decision** until contact form fields and recipient email are confirmed.)*
