
# PRD — Fit Forge

> **Document Status:** Updated (2026-12-05) — MVP Implemented & Production-Ready (Vercel + Render); Business Content & Selected Items Pending Owner Approval  
> **Reference Documents:** `docs/DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`

## 1. Product Overview

Fit Forge is a responsive website for a gym. Visitors should be able to learn about the gym, explore membership plans, create an account, verify their email, and purchase a membership online. Registered members should be able to view their membership information, digital membership card (with QR code), payment history, manual renewals, and cancellation requests. Authorized staff can access a minimal, protected Staff Verification interface to verify member QR passes and review cancellation requests.

The first release (MVP) focuses on the public gym website, role-based member and staff authentication, membership plan selection (1 month, 6 months, 1 year in INR), one-time and manual renewal payments using Razorpay, QR verification, and cancellation request workflows.

The website will be built as a full-stack JavaScript (MERN) application.

## 2. Problem and Product Goals

### 2.1 Problem

Potential gym members need a convenient way to understand the gym's facilities and membership options. They should not have to visit the gym just to see the available plans or begin the membership purchase process.

After purchasing, members need a place to check their membership status and payment history.

### 2.2 Goals

- Present the gym, its facilities, and its services clearly.
- Display the available membership plans and their durations.
- Allow visitors to register, log in, and log out.
- Allow authenticated users to select and purchase a membership online.
- Verify payments securely on the server before activating a membership.
- Give members access to their membership details and payment history.
- Provide a responsive experience on desktop, tablet, and mobile devices.

### 2.3 Not Goals for the MVP

The following are **[Confirmed Out of Scope]** unless approved later:

- Recurring or automatic subscription billing (confirmed: manual renewal only).
- Native Android or iOS applications.
- Trainer scheduling, booking, or trainer management.
- Diet plans, workout tracking, or fitness analytics.
- A complex gym staff or multi-branch management system.
- An Admin Dashboard (**Confirmed:** excluded from MVP).

## 3. Target Users

### 3.1 Visitors

People who want to learn about the gym, review its facilities, and compare membership plans.

### 3.2 Registered Members (`member` role — Confirmed)

People who have created and verified an account and want to purchase, renew, view, use (via digital QR card), or request cancellation of a gym membership.

### 3.3 Staff (`staff` role — Confirmed)

Gym front-desk/verification staff whose accounts are **created manually by the system owner** (no public staff signup). Staff use the shared login flow and are routed/authorized to access the minimal, protected **Staff Verification** interface to verify member QR passes and approve/reject pending membership cancellation requests.

### 3.4 Administrator (`admin` dashboard — Confirmed Out of Scope for MVP)

A full Administrator Dashboard is **not** part of the MVP. Only the minimal Staff Verification interface and manual owner-provisioned staff accounts are included.

## 4. Core User Journeys

### 4.1 Discover the Gym

1. A visitor opens the homepage.
2. The visitor reviews the gym introduction, facilities, and other relevant information.
3. The visitor opens the membership plans page.
4. The visitor compares the available plan durations.
5. The visitor chooses whether to register or log in to continue.

### 4.2 Create an Account & Verify Email (`Confirmed`)

1. A visitor opens the registration page.
2. The visitor enters the required registration details.
3. The system validates the submitted information.
4. The server securely stores the new account (unverified) and sends a 6-digit verification OTP email.
5. The user enters the 6-digit OTP on `/verify-email` to verify their email address before accessing full member features.
6. The user receives a clear success or error message.

Email verification is **Confirmed (Required)**. Additional optional/required registration fields beyond full name, email, and password remain **Pending Decision**.

### 4.3 Log In & Password Recovery (`Confirmed`)

1. A registered user (member or staff) opens the shared login page.
2. The user enters their credentials and optionally selects **Remember Me**.
3. The server verifies credentials and email verification status.
4. Session duration: **30 days** when Remember Me is selected; **browser-session duration** when Remember Me is not selected.
5. On success, the user is authenticated and redirected according to role (`member` → Member Dashboard; `staff` → Staff Verification).
6. On failure, the user sees a safe, understandable error message.
7. **Forgot Password:** Users who forget their password can request a secure, time-limited, single-use email reset link to set a new password.

### 4.4 Purchase or Manually Renew a Membership (`Confirmed`)

1. An authenticated member opens the membership plans page or clicks Renew from the Member Dashboard.
2. The member selects a 1-month, 6-month, or 1-year plan (in INR).
3. The server retrieves the authoritative current plan price at purchase time.
4. The application creates a Razorpay order through the backend.
5. The member completes payment through Razorpay (one-time payment; no automatic recurring billing).
6. The backend verifies the payment details and signature (plus webhook verification where configured).
7. The membership is activated only after successful server-side verification:
   - If the member has no active membership, the new membership starts upon activation.
   - If the member already has an active membership (early renewal), the new membership is queued and starts after the existing membership expires.
8. The user sees the payment result and updated membership information.

A browser redirect or client-side success message alone must never activate a membership.

### 4.5 View Membership Details & Digital QR Card (`Confirmed`)

1. An authenticated member opens the Member Dashboard or My Membership page.
2. The system displays the member's current membership status, plan, start/expiry dates, any queued upcoming renewal, and their **digital membership card with QR code** (when active).
3. If there is no active membership, the page explains this and provides a path to view plans.

### 4.6 View Payment History (`Confirmed`)

1. An authenticated member opens Payment History.
2. The system displays only payment records belonging to that member.
3. Each record shows the available relevant details, such as plan, amount (INR), date, and payment status.

### 4.7 Request or Withdraw Membership Cancellation (`Confirmed`)

1. An authenticated member with an active paid membership submits a cancellation request (only **one pending cancellation request** is allowed per membership).
2. The system records the request as pending, triggers a **cancellation submitted** email to the member, and notifies staff (in-page notification + designated staff email).
3. While pending, the member may **withdraw** the cancellation request.
4. If staff approve the request, the cancellation takes effect at the **end of the current paid period** (access remains until expiry), a **cancellation approved** email is sent, and the staff notification updates automatically.
5. If staff reject the request, the membership remains active, a **cancellation rejected** email is sent, and the staff notification updates automatically.

### 4.8 Staff QR Verification & Cancellation Review (`Confirmed`)

1. A staff member logs in through the shared login page with a manually provisioned `staff` account.
2. Staff opens the minimal, protected **Staff Verification** page.
3. Staff scans or enters a member's QR token/code; the backend verifies membership validity and logs the result in QR verification history.
4. Staff views in-page notifications for pending cancellation requests and approves or rejects them from the minimal cancellation management section, automatically updating notification state and sending outcome emails.

## 5. Functional Requirements

### 5.1 Public Website

- **[Confirmed]** Provide Homepage, About, Membership Plans, and Contact pages with consistent navigation.
- **[Confirmed]** Keep the **Trainer/Coaching** and **Testimonials** sections on the Homepage as **informational sections only** (no booking, scheduling, or trainer management).
- **[Placeholder / Pending]** Gym-specific facts, legal/business identity, contact details, photographs, coach/trainer details, and customer testimonials must use clearly marked placeholders until approved real content is provided. Do not invent these details.

### 5.2 Registration and Authentication

- **[Confirmed]** Users can register, verify their email (required), log in via shared login, and log out.
- **[Confirmed]** **Password recovery:** Forgot-password flow using a secure, time-limited, single-use email reset link.
- **[Confirmed]** **Session persistence (Remember Me):** `30 days` when Remember Me is selected; `browser-session duration` when not selected.
- **[Confirmed]** Role-based access control supporting `member` and `staff` roles; `staff` accounts are created manually by the system owner (no public staff registration).
- **[Confirmed]** Inputs must be validated on both client and server; passwords must be securely hashed before storage; protected API routes and pages must enforce authentication and resource ownership.
- **[Pending Decision]** Exact required/optional registration fields beyond full name, email, and password (e.g., phone number, terms checkbox) and minimum password length (`6` vs `8` characters).

### 5.3 Membership Plans

The **[Confirmed]** plan durations and currency (`INR / ₹`) are:

| Plan | Duration | Currency | Price |
|---|---|---|---:|
| Monthly | 1 month (`Confirmed`) | INR (₹) (`Confirmed`) | `[Pending Owner Approval]` |
| Half-yearly | 6 months (`Confirmed`) | INR (₹) (`Confirmed`) | `[Pending Owner Approval]` |
| Yearly | 1 year (`Confirmed`) | INR (₹) (`Confirmed`) | `[Pending Owner Approval]` |

Requirements:

- **[Confirmed]** Display each plan's name, duration, price, and approved inclusions, making plans easy to compare.
- **[Confirmed]** The backend must be the source of truth for plan prices (using current plan price at purchase time). Never trust an amount submitted by the browser.
- **[Placeholder / Pending]** Approved prices, plan inclusions/benefits, facilities, restrictions, joining fees, promoted/recommended tier badge, and GST/tax treatment must not be invented and remain placeholders until confirmed.

### 5.4 Member Dashboard

- **[Confirmed]** Provide a protected dashboard for authenticated members (`member` role).
- **[Confirmed]** Show membership summary (active, queued/upcoming renewal, expired, pending, or empty state) and digital membership card / QR shortcut.
- **[Confirmed]** Provide manual **Renew Membership** action routing to Razorpay checkout (no auto-recurring billing).
- **[Confirmed]** Provide navigation to My Membership, Payment History, and Membership Plans.

### 5.5 My Membership & Digital QR Card

- **[Confirmed]** Display membership plan, duration, status, start/end dates, and any queued early renewal (which starts after the existing membership expires).
- **[Confirmed]** Display the member's **digital membership card with QR code** for staff verification when the membership is active.
- **[Confirmed]** Allow members to submit a **cancellation request** (maximum one pending request per membership) and **withdraw** a pending cancellation request.
- **[Confirmed]** Approved cancellations take effect at the **end of the paid period**.
- **[Confirmed]** Do not show a membership as active until backend payment verification succeeds.

### 5.6 Payment History

- **[Confirmed]** Display the authenticated member's payment records (plan, amount in INR, payment date, status, transaction/order reference).
- **[Confirmed]** Enforce strict ownership checks on the backend for every payment-history request.
- **[Pending Decision]** Whether an invoice/receipt download modal or PDF view is required beyond displaying transaction details.

### 5.7 Contact

- **[Placeholder / Pending]** Display gym contact details using clearly marked placeholders until real address, phone, email, hours, and social links are provided.
- **[Pending Decision]** **Working Contact Form:** Whether to include an interactive submission form in MVP, its exact fields, backend delivery mechanism, and recipient email address.
- **[Pending Decision]** **Embedded Map:** Whether to embed a third-party map on Contact, and the actual gym map coordinates/location.

### 5.8 Staff Verification & Cancellation Management (`Confirmed`)

- **[Confirmed]** Provide a minimal, protected **Staff Verification** page accessible only to authenticated `staff` users.
- **[Confirmed]** Allow staff to verify a member's digital membership QR code/token against live backend membership status and record each check in **QR verification history**.
- **[Confirmed]** Include a minimal **Cancellation Management** section inside Staff Verification showing pending cancellation requests with **in-page notifications**.
- **[Confirmed]** Staff can **approve** or **reject** pending cancellation requests; approval sets cancellation effective at the end of the current paid period, automatically updates staff in-page notifications, and triggers member outcome emails (submitted, approved, rejected).
- **[Confirmed]** Notify one designated staff email address on new cancellation submissions (`[Pending Decision]` for the exact designated email address).

## 6. Pages and Screens

The MVP screens are:

| Page / Screen | Access | Status | Purpose |
|---|---|---|---|
| Home | Public | Confirmed (Trainer & Testimonials sections informational placeholders only) | Introduce the gym and guide visitors to key pages |
| About | Public | Confirmed (Placeholders for unconfirmed gym facts) | Explain the gym and its facilities |
| Membership Plans | Public | Confirmed (Placeholders for prices/inclusions) | Present 1-month, 6-month, and 1-year plans in INR |
| Contact | Public | Confirmed (Contact info placeholders; Contact Form & Map Pending Decision) | Show gym contact details and, if approved, form/map |
| Register | Public (`/register`, `/signup` alias) | Confirmed (Extra fields Pending Decision) | Create a member account and trigger verification email |
| Verify Email | Public (6-digit OTP) | Confirmed | Confirm user email via 6-digit numeric OTP |
| Login | Public (shared member/staff) | Confirmed | Authenticate member or staff with 30-day Remember Me or session duration |
| Forgot / Reset Password | Public (token link) | Confirmed | Request and complete single-use time-limited password reset |
| Member Dashboard | Authenticated (`member`) | Confirmed | Summarize membership status, renewal CTA, and quick actions |
| My Membership | Authenticated (`member`) | Confirmed | Show membership details, queued renewals, digital QR card, and cancellation request/withdrawal |
| Payment History | Authenticated (`member`) | Confirmed | Show the member's payment records in INR |
| Checkout / Payment Result | Authenticated (`member`) | Confirmed | Create Razorpay order, open Checkout, and show verified payment result |
| Staff Verification | Authenticated (`staff`) | Confirmed | Minimal protected view for QR membership verification, verification history, and cancellation review |
| Admin Dashboard | — | Confirmed Out of Scope | Not included in MVP |

## 7. Roles and Permissions

### Visitor

- View public pages and membership plans.
- Register, verify email, log in, or use password reset.
- Cannot view private member or staff information.

### Member (`member` role — Confirmed)

- Perform visitor actions.
- View their own dashboard, membership details, digital QR card, and payment history.
- Start a one-time membership purchase or manual renewal via Razorpay.
- Submit or withdraw a pending cancellation request for their own active membership.
- Cannot view or modify another member's records or access staff routes.

### Staff (`staff` role — Confirmed)

- Provisioned manually by the system owner; logs in via shared login.
- Access the minimal, protected Staff Verification interface.
- Verify member QR passes and view verification history.
- View pending cancellation requests (with in-page notifications) and approve or reject them.
- Cannot bypass payment verification, alter plan pricing, or access non-verification admin features.

### Administrator (`admin` — Confirmed Out of Scope for MVP)

- No Admin Dashboard is included in the MVP.

## 8. Data Requirements

The application uses MongoDB Atlas with Mongoose. Exact schemas, validation rules, and indexes are defined in `docs/DATABASE.md`.

### Core Entities

- **User:** ID, name, email, password hash, role (`member` | `staff`), email verification status & hashed 6-digit OTP/expiry/attempt metadata, password reset hashed token/expiry, timestamps.
- **MembershipPlan:** ID, name, duration (`1` month, `6` months, `1` year), price in INR (`[Pending Owner Approval]`), approved description/inclusions, active status.
- **Membership:** ID, member reference, plan reference, payment reference, startDate, endDate, status (`active`, `queued`, `expired`, `pending`, `cancelled_at_period_end`), QR verification token, timestamps.
- **Payment:** ID, member reference, plan reference, membership reference, amount, currency (`INR`), Razorpay order/payment/signature fields, status (`created`, `pending`, `paid`, `failed`, `cancelled`, `refunded`), verification/idempotency metadata.
- **CancellationRequest:** ID, membership reference, member reference, reason (optional), status (`pending`, `approved`, `rejected`, `withdrawn`), reviewedBy (staff reference), reviewedAt, effectiveEndDate, staff notification/read state, timestamps (unique partial index enforcing at most one `pending` request per membership).
- **QRVerificationHistory:** ID, membership reference, member reference, verifiedBy (staff reference), result (`valid`, `expired`, `invalid`, `not_found`), scannedAt, notes/metadata.

Store only required application data. Never store sensitive card numbers, CVVs, or UPI PINs.

## 9. External Services and Integrations

### 9.1 Razorpay (`Confirmed`)

Razorpay processes one-time purchases and manual renewals in **INR (₹)**.

Requirements:

- Create payment orders from the backend using server-side Razorpay credentials and authoritative DB plan prices.
- Keep secret keys and webhook secrets on the server only.
- Verify payment signatures (and webhook signatures where configured) on the backend.
- Handle duplicate payment notifications idempotently.
- Never activate a membership based solely on frontend callback data.
- Clearly handle `success`, `failed`, `cancelled`, and `pending` payment outcomes.

### 9.2 Transactional Email Service (`Confirmed Required` — Brevo HTTPS API + SMTP Fallback Implemented)

Required for:

- Email verification 6-digit OTPs on registration and resend.
- Secure, time-limited, single-use forgot-password reset links.
- QR code regeneration security notice.
- Member cancellation emails (`submitted`, `approved`, `rejected`).
- Staff notification email sent to one designated staff email address on cancellation submission.

**Implementation & Transport Architecture (2026-12-05):**
- Primary provider: **Brevo HTTPS API** (`POST https://api.brevo.com/v3/smtp/email` over port 443 when `BREVO_API_KEY` + verified `EMAIL_FROM` are set — avoids Render free-tier outbound SMTP port blocks).
- Fallback provider: **Nodemailer SMTP** (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM`); in local `development` mode without either configured, falls back to local JSON transport and terminal dev logging.
- In production, missing email configuration or failed delivery returns HTTP `502 EMAIL_DELIVERY_FAILED` and rolls back newly registered unverified users.
- Redacted delivery diagnostics (`provider`, `brevoApiKeySet`, `smtpConfigured`, `emailFromSet`, masked `sender`, `staffNotificationEmailSet`, `lastSuccessAt`, `lastError` with keys/passwords/emails/6-digit OTPs stripped) are exposed on `GET /api/health` without leaking secrets.

### 9.3 Other Integrations (`Pending Decision` / Out of Scope)

Embedded maps (Contact page), analytics, or contact-form email routing must not be added without explicit owner approval.

## 10. Non-Functional Requirements

### 10.1 Responsive Design

- Support desktop, tablet, and mobile screen sizes.
- Keep navigation, forms, plan cards, and dashboards usable on small screens.

### 10.2 Usability and Accessibility

- Use clear navigation and readable text.
- Provide labels for form fields.
- Make interactive controls usable with a keyboard.
- Provide visible validation and status feedback.
- Do not communicate status using color alone.

### 10.3 Performance

- Avoid unnecessarily large images and assets.
- Load only the data needed for each page.
- Use sensible loading states for network operations.
- Avoid unnecessary repeated API requests.

### 10.4 Security

- Validate and sanitize untrusted input on the server.
- Hash passwords using an established password-hashing algorithm.
- Protect private routes and enforce authorization on the backend.
- Keep secrets in environment variables and out of source control.
- Use secure cookie and transport settings appropriate to the chosen authentication design.
- Apply appropriate rate limiting to sensitive endpoints such as login and registration.
- Do not trust client-supplied prices, user IDs, payment status, or membership status.
- Verify payment signatures and handle duplicate events safely.
- Return safe error messages without exposing secrets or internal stack traces.

### 10.5 Maintainability

- Use a clear and consistent project structure.
- Separate frontend, backend, and shared responsibilities.
- Use reusable UI components where appropriate.
- Keep configuration and secrets out of application source code.
- Document setup, environment variables, scripts, and deployment steps.

## 11. UI States and Error Handling

Relevant pages and actions must include appropriate states:

- Loading state while data is being fetched.
- Empty state when the member has no membership or payment history.
- Validation feedback for invalid form input.
- Authentication error for invalid login details.
- Network or server error when a request fails.
- Payment success, failure, cancellation, and pending states.
- Clear feedback when a protected page requires login.

Do not display a success state unless the corresponding operation has actually succeeded.

## 12. MVP Scope (`Confirmed`)

The confirmed MVP includes:

1. Responsive public gym website (`Home`, `About`, `Membership Plans`, `Contact`) with informational-only Homepage Trainer/Coaching & Testimonials placeholders.
2. Member registration with **required email verification**.
3. Shared login (`member` and manually-created `staff` roles), **30-day Remember Me** vs **browser-session** duration, logout, and **time-limited single-use forgot-password reset**.
4. Three membership durations (`1 month`, `6 months`, `1 year`) priced in **INR (₹)** (prices/inclusions pending owner confirmation).
5. Backend-managed plan prices using current plan price at purchase time.
6. One-time Razorpay membership purchase and manual renewal through Member Dashboard (early renewals start after existing membership expires).
7. Server-side payment verification before membership activation.
8. Member Dashboard, My Membership (including digital membership card & QR code), and Payment History.
9. Member cancellation request submission & withdrawal (max 1 pending per membership; approved cancellation takes effect at end of paid period) with member & staff email notifications.
10. Minimal protected **Staff Verification** page for QR verification (+ history) and staff cancellation review with auto-updating in-page notifications.
11. Validation, error handling, security controls, testing, and deployment preparation.

Any item that depends on an unresolved business decision remains marked as **Pending / Placeholder** rather than being invented.

## 13. Out of Scope for the MVP (`Confirmed`)

Do not implement:

- Recurring subscriptions or automatic renewals.
- Admin dashboard and self-service staff account creation.
- Native mobile applications.
- Workout, diet, or health tracking.
- Class or trainer booking/scheduling.
- Multi-branch gym management.
- Referral, coupon, or loyalty systems.
- Chat or social features.

## 14. Success Criteria and Acceptance Checks

The MVP can be considered ready for release when:

- Public pages render correctly on desktop and mobile.
- Visitors can navigate to the main pages.
- A user can register, log in, and log out.
- Invalid input is handled with understandable feedback.
- Unauthenticated users cannot access protected member data.
- A member cannot access another member's membership or payment history.
- The available plans display the approved durations and prices.
- A payment order is created through the backend.
- A membership is not activated when payment verification fails.
- A verified successful payment results in the correct membership record.
- Duplicate payment events do not create duplicate memberships or payment effects.
- Payment history displays the correct member's records.
- Important success, empty, loading, and error states are tested.
- No secret keys or sensitive credentials are exposed in frontend code or source control.

## 15. Proposed Technology Stack

| Area | Technology | Status |
|---|---|---|
| Frontend | React.js (`^18.3.1`) | Confirmed |
| Frontend build tool | Vite (`^6.0.11`) | Confirmed |
| Styling | Tailwind CSS (`^3.4.17`) | Confirmed |
| Backend | Node.js | Confirmed |
| Backend framework | Express.js (`^4.21.2`) | Confirmed |
| Database & ODM | MongoDB Atlas + Mongoose (`^8.9.5`) | Confirmed |
| Payment gateway | Razorpay (`^2.9.5`) | Confirmed |
| Transactional Email | Brevo HTTPS API + Nodemailer SMTP fallback | Implemented |
| Deployment & Hosting | Vercel (frontend) + Render (backend) | Configured |
| Version control | Git and GitHub | Confirmed |
| Development environment | Visual Studio Code / Antigravity | Confirmed |

Confirm hosting limits, email service limits, and production service costs before deployment.

## 16. Decisions Requiring Confirmation (Remaining Open Questions)

The following business and technical decisions are genuinely unresolved and must stay as placeholders until confirmed by the project owner:

1. **Gym legal & brand identity:** What is the final legal/business identity, public brand name (`"Fit Forge"` vs `"FitForge"`), and logo?
2. **Real contact details & hours:** What are the real gym address, phone number, public email, staffed hours, and social media links?
3. **Membership prices:** What are the approved INR (₹) prices for the 1-month, 6-month, and 1-year plans?
4. **Facilities, plan inclusions, restrictions & joining fees:** What exact facilities, plan inclusions, restrictions, and joining fees (if any) apply?
5. **GST rate / tax treatment:** Is GST included in plan prices or itemized separately (and at what rate) on checkout and receipts?
6. **Additional registration fields:** Beyond full name, email, and password, which fields (e.g., phone number, terms acceptance) are required, and is the minimum password length `6` or `8` characters?
7. **Contact page form:** Should the Contact page include a working submission form, what fields should it have, and what is the actual contact-form recipient email?
8. **Contact page embedded map:** Should an embedded map be included, and what is the actual gym map location/provider?
9. **Email provider & staff alert recipient:** Transactional email transport is implemented as **Brevo HTTPS API (`BREVO_API_KEY`) with Nodemailer SMTP fallback**. Set `BREVO_API_KEY`, a Brevo-verified `EMAIL_FROM`, and the designated `STAFF_NOTIFICATION_EMAIL` in production environment variables.
10. **Payment failure, dispute & refund policy:** What is the business rule when a Razorpay payment is disputed, refunded, or fails after debit (separate from end-of-period membership cancellation)?
11. **Hosting and domain:** Live staging/deployment targets are **Vercel** (frontend) and **Render** (backend); confirm final custom domain when ready.

Do not silently decide these items. Record approved answers in the project documentation before implementing affected features.

## 17. Project Documentation and Development Workflow

The project will be developed in stages. Maintain `prd.md` at the project root and keep stage documentation inside `docs/`:

- `prd.md` — product requirements and scope.
- `docs/DESIGN.md` — approved visual design, pages, components, and responsive behavior.
- `docs/ARCHITECTURE.md` — application structure, technology decisions, and system flows.
- `docs/DATABASE.md` — data models, relationships, and indexes.
- `docs/API.md` — backend endpoints, request/response expectations, and authorization.

Development proceeds in small stages with checks/tests before moving forward.


## 18. Proposed Project Folder Structure

The following is the proposed folder structure for the Fit Forge application. It is a development blueprint; creating these folders and files belongs to the project setup stage. Do not generate the complete structure or application code during PRD review.

```text
FitForge/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   └── ui/
│   │   │
│   │   ├── pages/
│   │   │   ├── Home/
│   │   │   ├── About/
│   │   │   ├── Membership/
│   │   │   ├── Trainers/
│   │   │   ├── Contact/
│   │   │   ├── Auth/
│   │   │   ├── Dashboard/
│   │   │   └── Admin/       # Reserved; do not implement unless approved
│   │   │
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── routes/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── .env                 # Local only; never commit
│   ├── .env.example         # Safe variable-name template; commit this
│   └── package.json
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── validators/
│   ├── tests/
│   ├── .env                 # Local only; never commit
│   ├── .env.example        # Safe variable-name template; commit this
│   ├── app.js
│   ├── server.js
│   └── package.json
│
├── docs/
│   ├── PRD.md
│   ├── DESIGN.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   └── IMPLEMENTATION_PLAN.md
│
├── AGENTS.md
├── .gitignore
└── README.md
```

### 18.1 Folder Structure Rules

- Keep frontend and backend code separate.
- Keep reusable frontend components in `frontend/src/components/`.
- Keep page-level UI in the relevant folders under `frontend/src/pages/`.
- Keep backend request handlers, data models, routes, middleware, validation, and service logic separated by responsibility.
- Keep project documentation in `docs/`.
- Keep `AGENTS.md`, `.gitignore`, and `README.md` at the project root.
- The `Trainers/` page folder is reserved in the proposed structure. A public Trainers page is not currently a confirmed MVP requirement; implement it only if approved.
- The `Admin/` page folder is reserved for possible future work. The admin dashboard remains outside the confirmed MVP scope and must not be implemented without explicit approval.
- The folder structure may be refined during the Architecture and Implementation Planning stages, but changes must be explained and approved before they are made.

## 19. Environment Variables and Secret Management

Environment variables must be used for configuration that differs between development and production, and for credentials or secrets. The exact configuration will be finalized during the Architecture and Project Setup stages.

### 19.1 Frontend Environment File

The frontend uses a local `frontend/.env` file (and Vercel environment variables in production). For a Vite frontend, only variables prefixed with `VITE_` are exposed to browser-side code. Therefore, frontend environment variables must never contain private credentials or secrets.

Current `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_RAZORPAY_KEY_ID=
```

Client-side routes (such as `/dashboard/membership`, `/staff/verify`, `/signup`) are served in production via `frontend/vercel.json` rewriting all paths to `/index.html`.

### 19.2 Backend Environment File

The backend keeps its private configuration in a local `backend/.env` file (and Render Environment variables in production). Current `backend/.env.example`:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=
CLIENT_URL=http://localhost:5173
FRONTEND_URL=
APP_BASE_URL=http://localhost:5173

# Authentication
JWT_SECRET=
JWT_EXPIRES_SESSION=24h
JWT_EXPIRES_REMEMBER=30d
MIN_PASSWORD_LENGTH=8

# Transactional Email (Brevo HTTPS API recommended on Render, or SMTP fallback)
BREVO_API_KEY=
EMAIL_FROM=
EMAIL_HOST=
EMAIL_PORT=587
EMAIL_USER=
EMAIL_PASS=
STAFF_NOTIFICATION_EMAIL=

# Razorpay (Configured in payment phase)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

In production (`NODE_ENV=production`), `backend/app.js` enables `app.set('trust proxy', 1)` for Render's reverse proxy, sets JWT `HttpOnly` cookies with `secure: true` and `sameSite: 'none'` for cross-origin Vercel ↔ Render auth, and restricts CORS (`credentials: true`) to `CLIENT_URL` / `FRONTEND_URL`.

### 19.3 Environment Variable Rules

- Add `.env` files to `.gitignore`; never commit real environment files or secret values.
- Commit `.env.example` files containing variable names and safe example values only. Never put real credentials in these example files.
- Keep MongoDB credentials, Razorpay secret keys, webhook secrets, and authentication secrets on the backend only.
- The frontend may receive only values that are intentionally public, such as the API base URL and, where required by the Razorpay Checkout integration, the public Razorpay Key ID.
- Validate required environment variables when the backend starts and provide a clear configuration error if a required value is missing.
- Use separate credentials and configuration for development and production.
- Never paste real secrets into source code, documentation, screenshots, public repositories, or AI prompts.

## 20. Instructions for AI Coding Agents

When working on this project:

1. Read this complete PRD before proposing implementation.
2. Treat approved requirements as the source of truth.
3. Do not invent gym details, plan prices, discounts, benefits, or business rules.
4. Identify missing decisions and ask before making choices that affect product behavior, security, or payments.
5. Do not start coding when the requested stage is documentation or review only.
6. Do not modify this PRD or create extra files unless the user explicitly asks.
7. Keep changes limited to the current approved development stage.
8. Explain which files will be created or changed and why.
9. Give exact commands and file paths for setup and testing.
10. Never expose secrets or bypass backend authorization and payment verification.
11. Report what was implemented, what was tested, test results, and known limitations.
12. Wait for user approval before proceeding to the next stage.

## 21. Decision History

| Date | Decision | Outcome |
|---|---|---|
| 2026-12-04 | Homepage Trainer/Coaching & Testimonials | Kept as informational homepage sections only using clearly marked placeholders (no booking/scheduling/management). |
| 2026-12-04 | Currency & Plan Durations | Confirmed **INR (₹)** for **1 month**, **6 months**, and **1 year** plans. |
| 2026-12-04 | Payment & Activation | Confirmed **Razorpay** one-time payments only (no auto-recurring subscriptions); membership activates only after backend payment verification. |
| 2026-12-04 | Renewal Behavior & Pricing | Confirmed manual renewal via Member Dashboard using Razorpay; early renewal starts after existing membership expires; priced at current plan price at purchase time. |
| 2026-12-04 | Auth, Verification & Recovery | Confirmed **email verification required**; **forgot password** via secure, time-limited, single-use email reset link; **Remember Me** = `30 days`, otherwise **browser-session** duration. |
| 2026-12-04 | Roles, Staff & Admin Scope | Confirmed **Admin Dashboard out of MVP**; **shared login** with `member` and `staff` roles; staff accounts created manually by system owner; minimal protected **Staff Verification** page for QR verification. |
| 2026-12-04 | Membership Cancellation Workflow | Confirmed member submits cancellation request (max 1 pending per membership; withdrawable while pending); staff reviews in minimal section inside Staff Verification; approved cancellation takes effect at end of paid period; emails sent on submitted/approved/rejected; staff alerted via auto-updating in-page notification + one designated staff email. |
| 2026-12-04 | Styling Stack | Confirmed **Tailwind CSS** (`frontend/tailwind.config.js`) aligned with Google Stitch Athletic Dark System tokens. |
| 2026-12-05 | Production Hosting, CORS & SPA Routing | Configured Render backend (`trust proxy`, `FRONTEND_URL` + `CLIENT_URL` CORS, cross-origin `secure`/`sameSite: 'none'` cookies) and Vercel SPA rewrite (`frontend/vercel.json`). |
| 2026-12-05 | Renewal Copy, Home Quick Links & `/signup` Alias | Aligned manual one-time renewal wording across Membership Plans cards, comparison table, and Checkout; added `/signup` redirect alias to `/register` and direct route links across Homepage sections. |
| 2026-12-05 | Transactional Email via Brevo HTTPS API | Implemented Brevo HTTPS API (`BREVO_API_KEY` + verified `EMAIL_FROM`) as primary email delivery with Nodemailer SMTP fallback, keeping `502 EMAIL_DELIVERY_FAILED` rollback and secret-safe error logging. |
| 2026-12-05 | Safe `/api/health` Email Diagnostics | Added `commit` (`RENDER_GIT_COMMIT` 7-char prefix) and redacted `email` diagnostics (`provider`, `brevoApiKeySet`, `smtpConfigured`, `emailFromSet`, masked `sender`, `lastSuccessAt`, `lastError`) to `GET /api/health`. |

