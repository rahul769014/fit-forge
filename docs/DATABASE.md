# DATABASE.md — Fit Forge

> **Status:** Proposed Mongoose Data Model Specification (Documentation Stage — Do not create model files yet)  
> **Database:** MongoDB Atlas via Mongoose (`backend/models/`)  
> **Related Docs:** [prd.md](../prd.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [API.md](./API.md)

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o{ Membership : "owns (member)"
    User ||--o{ Payment : "initiates (member)"
    User ||--o{ CancellationRequest : "submits (member) / reviews (staff)"
    User ||--o{ QRVerificationHistory : "verified (member) / scans (staff)"
    MembershipPlan ||--o{ Membership : "defines"
    MembershipPlan ||--o{ Payment : "priced from"
    Payment ||--o| Membership : "activates or queues"
    Membership ||--o{ CancellationRequest : "has max 1 pending"
    Membership ||--o{ QRVerificationHistory : "logged on scan"
```

---

## 2. Collection Schemas

### 2.1 `User` (`users`)

Stores both `member` accounts (public registration + required email verification) and `staff` accounts (created manually by the system owner).

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `fullName` | `String` | Yes | `trim: true`, `minlength: 2`, `maxlength: 100` |
| `email` | `String` | Yes | `unique: true`, `lowercase: true`, `trim: true`, valid email format |
| `passwordHash` | `String` | Yes | `select: false`; bcrypt hash (never plain text) |
| `role` | `String` | Yes | Enum: `'member'`, `'staff'`; default `'member'` (staff set only manually by owner) |
| `isEmailVerified` | `Boolean` | Yes | Default `false` (`true` for owner-created staff) |
| `emailVerificationOtpHash` | `String` | No | `select: false`; HMAC-SHA256 hash of `email:otp` (single-use 6-digit OTP) |
| `emailVerificationExpiresAt` | `Date` | No | `select: false`; 5 minutes from OTP issue |
| `emailVerificationAttempts` | `Number` | No | `select: false`; default `0`, locked/invalidated after 5 failed attempts |
| `emailVerificationLastSentAt` | `Date` | No | `select: false`; tracks last OTP send time for resend cooldown (`30s`) |
| `passwordResetTokenHash` | `String` | No | `select: false`; SHA-256 hash of single-use reset token |
| `passwordResetExpiresAt` | `Date` | No | `select: false`; e.g., 15–30 minutes from issue |
| `isActive` | `Boolean` | Yes | Default `true` |
| `phone` | `String` | No | Optional member contact phone number (max 20 characters) |
| `profilePhoto` | `String` | No | Optional validated profile photo (raster data URI or HTTP(S) URL) |
| `createdAt` / `updatedAt` | `Date` | Auto | `timestamps: true` |

**Indexes:**
- `{ email: 1 }` (`unique: true`)
- `{ role: 1 }`

---

### 2.2 `MembershipPlan` (`membershipplans`)

Stores the three confirmed membership durations in INR (`₹`). Prices, inclusions, and recommended flag remain `[Pending Owner Approval]` before seeding live values.

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `name` | `String` | Yes | e.g., `'Monthly Membership'`, `'Half-Yearly Membership'`, `'Yearly Membership'` |
| `slug` | `String` | Yes | `unique: true`, enum: `'monthly'`, `'half-yearly'`, `'yearly'` |
| `durationMonths` | `Number` | Yes | Enum: `1`, `6`, `12` (`Confirmed`) |
| `durationLabel` | `String` | Yes | `'1 Month'`, `'6 Months'`, `'1 Year'` |
| `currency` | `String` | Yes | Enum: `'INR'`, default `'INR'` (`Confirmed`) |
| `priceInPaise` | `Number` | Yes | Integer `>= 0` (authoritative Razorpay unit; `[Pending Owner Approval]`) |
| `description` | `String` | No | `[Placeholder until approved]` |
| `inclusions` | `[String]` | No | `[Placeholder until approved]` |
| `isRecommended` | `Boolean` | Yes | Default `false` (`[Pending Decision]`) |
| `isActive` | `Boolean` | Yes | Default `true` |
| `displayOrder` | `Number` | Yes | `1`, `2`, `3` |
| `createdAt` / `updatedAt` | `Date` | Auto | `timestamps: true` |

**Indexes:**
- `{ slug: 1 }` (`unique: true`)
- `{ isActive: 1, displayOrder: 1 }`

---

### 2.3 `Membership` (`memberships`)

Created **only** after backend payment verification succeeds. Supports initial activation and stacked early renewals.

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `userId` | `ObjectId` | Yes | `ref: 'User'` |
| `planId` | `ObjectId` | Yes | `ref: 'MembershipPlan'` |
| `paymentId` | `ObjectId` | Yes | `ref: 'Payment'`, `unique: true` (1 membership per verified payment) |
| `planNameSnapshot` | `String` | Yes | Preserves plan name at purchase time |
| `durationMonthsSnapshot` | `Number` | Yes | Preserves duration (`1`, `6`, `12`) |
| `pricePaidInPaise` | `Number` | Yes | Snapshot of current plan price at purchase time (`Confirmed`) |
| `startDate` | `Date` | Yes | Immediate on new purchase; existing `endDate` on early renewal |
| `endDate` | `Date` | Yes | Calculated from `startDate + durationMonthsSnapshot` |
| `status` | `String` | Yes | Enum: `'pending'`, `'active'`, `'queued'`, `'cancelled_at_period_end'`, `'expired'` |
| `qrToken` | `String` | Yes | `unique: true`; cryptographically random token for digital QR pass |
| `cancelledAt` | `Date` | No | Timestamp when staff approved cancellation (effective at `endDate`) |
| `createdAt` / `updatedAt` | `Date` | Auto | `timestamps: true` |

**Membership Statuses:**
- `pending`: Reserved fallback if a record is pre-staged prior to confirmation (never treated as active).
- `active`: Paid, verified, and currently within `[startDate, endDate)`.
- `queued`: Early manual renewal verified and paid; starts automatically once the current membership's `endDate` is reached.
- `cancelled_at_period_end`: Staff approved member's cancellation request; member retains gym/QR access until `endDate`, after which it becomes `expired`.
- `expired`: `endDate <= now`.

**Indexes:**
- `{ userId: 1, status: 1, endDate: -1 }`
- `{ paymentId: 1 }` (`unique: true`)
- `{ qrToken: 1 }` (`unique: true`)

---

### 2.4 `Payment` (`payments`)

Tracks every Razorpay checkout attempt and verification state for ownership-scoped history and idempotent reconciliation. **Never stores card numbers, CVVs, or UPI PINs.**

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `userId` | `ObjectId` | Yes | `ref: 'User'` |
| `planId` | `ObjectId` | Yes | `ref: 'MembershipPlan'` |
| `membershipId` | `ObjectId` | No | `ref: 'Membership'`, set once verified and activated/queued |
| `amountInPaise` | `Number` | Yes | Integer `> 0` copied from backend `MembershipPlan` |
| `currency` | `String` | Yes | Enum: `'INR'`, default `'INR'` |
| `isRenewal` | `Boolean` | Yes | `true` if purchased while another membership was active/queued |
| `razorpayOrderId` | `String` | Yes | `unique: true` |
| `razorpayPaymentId` | `String` | No | `unique: true`, `sparse: true` |
| `razorpaySignature` | `String` | No | `select: false` |
| `status` | `String` | Yes | Enum: `'created'`, `'pending'`, `'paid'`, `'failed'`, `'cancelled'`, `'refunded'` |
| `verificationMethod` | `String` | No | Enum: `'checkout_signature'`, `'webhook'` |
| `verifiedAt` | `Date` | No | Timestamp of backend signature/webhook verification |
| `failureReason` | `String` | No | Safe human-readable reason (no sensitive gateway payload) |
| `processedWebhookEventIds` | `[String]` | No | Prevents duplicate webhook processing |
| `createdAt` / `updatedAt` | `Date` | Auto | `timestamps: true` |

**Payment Statuses:**
- `created`: Razorpay order created by backend; checkout opened or awaiting payment.
- `pending`: Payment submitted, awaiting final confirmation/webhook verification.
- `paid`: Signature/webhook verified on backend; linked `Membership` created.
- `failed`: Payment attempt failed or signature verification failed.
- `cancelled`: User dismissed/cancelled Razorpay Checkout before payment completion.
- `refunded`: Refund recorded (policy details pending owner decision).

**Indexes:**
- `{ userId: 1, createdAt: -1 }`
- `{ razorpayOrderId: 1 }` (`unique: true`)
- `{ razorpayPaymentId: 1 }` (`unique: true`, `sparse: true`)

---

### 2.5 `CancellationRequest` (`cancellationrequests`)

Tracks member-submitted membership cancellation requests reviewed by staff.

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `membershipId` | `ObjectId` | Yes | `ref: 'Membership'` |
| `userId` | `ObjectId` | Yes | `ref: 'User'` (requesting member) |
| `reason` | `String` | No | `trim: true`, `maxlength: 500` |
| `status` | `String` | Yes | Enum: `'pending'`, `'approved'`, `'rejected'`, `'withdrawn'`; default `'pending'` |
| `effectiveEndDate` | `Date` | No | Set on approval to `membership.endDate` (end of paid period) |
| `reviewedBy` | `ObjectId` | No | `ref: 'User'` (`staff` reviewer) |
| `reviewedAt` | `Date` | No | Timestamp of approval or rejection |
| `staffNotes` | `String` | No | `maxlength: 500` |
| `staffNotificationStatus` | `String` | Yes | Enum: `'unread'`, `'resolved'`; default `'unread'` (auto-updates to `'resolved'` on approve/reject/withdraw) |
| `createdAt` / `updatedAt` | `Date` | Auto | `timestamps: true` |

**Cancellation Statuses:**
- `pending`: Submitted by member; awaiting staff decision; member may withdraw.
- `approved`: Staff approved; membership enters `cancelled_at_period_end` until paid `endDate`.
- `rejected`: Staff rejected; membership remains `active`.
- `withdrawn`: Member withdrew the request while `pending`.

**Indexes:**
- `{ membershipId: 1 }` with `unique: true` and `partialFilterExpression: { status: 'pending' }` — **enforces max one pending cancellation request per membership**.
- `{ userId: 1, createdAt: -1 }`
- `{ status: 1, staffNotificationStatus: 1, createdAt: -1 }`

---

### 2.6 `QRVerificationHistory` (`qrverificationhistories`)

Audit log of every QR check performed on the Staff Verification page.

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto | Primary key |
| `membershipId` | `ObjectId` | No | `ref: 'Membership'` (`null` if `not_found`) |
| `memberId` | `ObjectId` | No | `ref: 'User'` (`null` if `not_found`) |
| `verifiedBy` | `ObjectId` | Yes | `ref: 'User'` (`staff` user who ran the check) |
| `scannedTokenHash` | `String` | Yes | SHA-256 hash of scanned token (avoids exposing raw active QR tokens in logs) |
| `result` | `String` | Yes | Enum: `'valid'`, `'expired'`, `'invalid'`, `'not_found'` |
| `notes` | `String` | No | e.g., `'Active membership'`, `'Cancelled — valid until end of paid period'`, `'Queued for future start'` |
| `scannedAt` | `Date` | Yes | Default `Date.now` |

**Indexes:**
- `{ scannedAt: -1 }`
- `{ memberId: 1, scannedAt: -1 }`
- `{ verifiedBy: 1, scannedAt: -1 }`

---

## 3. Key Business & Data Integrity Rules

1. **Email Verification Required:** `User.isEmailVerified` must be `true` before logging into member features or initiating payments.
2. **Authoritative INR Pricing:** `Payment.amountInPaise` and `Membership.pricePaidInPaise` are always copied on the server from `MembershipPlan.priceInPaise` at purchase time.
3. **No Premature Activation:** `Membership` records are never created in `active` or `queued` state until Razorpay HMAC signature or webhook verification succeeds.
4. **Early Renewal Stacking:** If an `active` or `cancelled_at_period_end` membership exists, a newly verified renewal becomes `queued` with `startDate = latestEndDate`.
5. **Single Pending Cancellation:** Enforced at both the service layer and MongoDB partial unique index (`status: 'pending'`).
6. **End-of-Period Cancellation:** Approving cancellation never deletes or immediately terminates paid access; `effectiveEndDate` equals the current `endDate`.
