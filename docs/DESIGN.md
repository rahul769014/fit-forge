# DESIGN.md — Fit Forge

> **Status:** Approved Visual Direction & MVP Screen Specification (Placeholders retained for unconfirmed business content)  
> **Sources of Truth:** [prd.md](../prd.md) and [design-preference/stitch_fitforge_gym_website_ui_ux](../design-preference/stitch_fitforge_gym_website_ui_ux)

---

## 1. Visual Direction & Design System (Google Stitch)

The UI follows the **FitForge — Athletic Dark System** defined in `design-preference/stitch_fitforge_gym_website_ui_ux/fitforge_design_system.md` and already configured in [frontend/tailwind.config.js](../frontend/tailwind.config.js).

### 1.1 Color Tokens

| Token | Hex | Usage |
|---|---|---|
| `surface` | `#09090B` | Primary page background |
| `surface-container-low` | `#111216` | Sticky navbar, sidebar, alternating sections, inputs |
| `surface-container` | `#17181D` | Cards, forms, tables |
| `surface-container-high` | `#1F2128` | Secondary buttons, table headers, active nav pills |
| `surface-container-highest` | `#282A33` | Hover states, skeleton blocks (`secondary`) |
| `on-surface` | `#F5F5F7` | Primary headings and body text |
| `on-surface-variant` | `#A1A3AD` | Secondary copy, labels, table headers |
| `outline` | `#3A3D47` | Input borders, secondary button borders, dividers |
| `outline-variant` | `#262830` | Hairline card/section/table borders |
| `primary` | `#DF3700` | Primary CTAs, brand badge, active focus border |
| `on-primary` | `#060606` | Text/icon on `primary` surfaces |
| `primary-container` | `#FF562A` | Primary hover, active nav text, highlights |
| `on-primary-container` | `#09090B` | Text on `primary-container` pills |
| `success` / `on-success` | `#22C55E` / `#0B1F12` | Active membership, verified QR, paid status |
| `warning` / `on-warning` | `#F59E0B` / `#1F1402` | Pending payment, pending cancellation, queued renewal |
| `error` / `on-error` | `#EF4444` / `#1C1C1C` | Expired membership, failed payment, rejected/invalid states |
| `scrim` | `#000000` | Hero image overlay and modal backdrops |

### 1.2 Typography & Icons

- **Display & Headlines (`Afacad Flux`):**
  - `display-xl`: `64px / 68px` (mobile `32px / 36px`), `700`
  - `display-lg`: `48px / 52px` (mobile `30px / 34px`), `700`
  - `headline-lg`: `36px / 42px` (mobile `26px / 32px`), `700`
  - `headline-md`: `28px / 34px`, `600`
- **Titles, Body & Labels (`Instrument Sans`):**
  - `title-lg` (`20px`), `title-md` (`16px`), `body-lg` (`18px`), `body-md` (`15px`), `body-sm` (`13px`), `label-lg` (`15px`), `label-md` (`13px`), `label-sm` (`11px`).
- **Monospace (`Spline Sans Mono`, `tabular-nums`):**
  - `mono-md` (`14px`) for INR prices, dates, transaction IDs, Razorpay order IDs, and QR token codes.
- **Icons:** `Material Symbols Outlined` (`1em` inline alignment).

### 1.3 Shape, Spacing, Elevation & Motion

- **Radii:** `sm` (`4px`), `DEFAULT` (`8px` — buttons/inputs), `md` (`12px` — cards/tables), `lg` (`16px` — auth card/large photos), `full` (`9999px` — status pills).
- **Spacing:** `xs` (`4px`), `sm` (`8px`), `md` (`16px`), `lg` (`24px`), `xl` (`32px`), `2xl` (`48px`), `3xl` (`64px`), `section` (`80px`).
- **Elevation:** Tonal surface stepping + `1px` `outline-variant` borders (no drop shadows on cards).
- **Motion:** `state-change` (`150ms cubic-bezier(0.2, 0, 0, 1)`), `surface-enter` (`240ms`), `surface-exit` (`160ms`). No looping decorative animations.

### 1.4 Reusable Components

*(Note: Stitch's `@components/*.html` sticker sheets were not present in the export; reusable React components will be built in `frontend/src/components/` matching the `data-component-id` HTML markup.)*

- **Buttons:** Primary (`bg-primary text-on-primary`), Secondary (`bg-surface-container-high border-outline`), Tertiary (nav text button), With-Icon, Icon-Only (`44x44px` mobile menu trigger).
- **Cards:** Elevated Info Card (`card-elevated`), Facility Photo Card (`card-facility`), Mission/Reason Card, Testimonial Card, Plan Action Card (`card-action`, optional `border-primary` highlight).
- **Badges:** Pill status tags (`Active`, `Queued`, `Pending`, `Cancelled at Period End`, `Expired`, `Paid`, `Failed`, `Cancelled`, `Valid`, `Invalid`). Status is always communicated with **icon + text label**, never color alone.
- **Inputs:** Standard labeled text/textarea and icon-prefixed inputs (`email`, `password` with accessible show/hide toggle).
- **Tables:** Horizontal-scroll wrapper (`overflow-x-auto`) with `bg-surface-container`, `surface-container-high` header, and `divide-outline-variant` rows.
- **Feedback:** Inline alert/status banners (`role="alert"` / `role="status"`), centered empty-state cards, and skeleton loaders (`aria-busy="true"`).

---

## 2. Brand & Content Placeholders (Do Not Invent)

Until the project owner supplies approved assets and business facts, all screens must use clearly marked placeholders instead of the sample Bengaluru copy found in the Stitch HTML exports:

| Item | Placeholder / Rule |
|---|---|
| Gym / Brand Name & Logo | `[GYM_BRAND_NAME]` (working title: `Fit Forge`) + `fitness_center` placeholder icon |
| Contact Info & Hours | `[GYM_ADDRESS]`, `[GYM_PHONE]`, `[GYM_PUBLIC_EMAIL]`, `[STAFFED_HOURS]`, `[SOCIAL_LINKS]` |
| Gym Stats & Story | `[CLUB_METRIC_1..4]`, `[FOUNDING_STORY]` |
| Facilities & Photos | Replace external `lh3.googleusercontent.com` Stitch URLs with approved local assets in `frontend/src/assets/` or labeled `[PHOTO_PLACEHOLDER]` frames |
| Membership Prices (INR) | `₹[MONTHLY_PRICE]`, `₹[HALF_YEARLY_PRICE]`, `₹[YEARLY_PRICE]` (fetched dynamically from backend) |
| Plan Inclusions & Fees | `[PLAN_INCLUSIONS_PENDING]`, `[JOINING_FEE_OR_NONE]` |
| Tax / GST Breakdown | `[TAX_TREATMENT_PENDING]` (do not hardcode `18% GST` unless owner approves) |
| Trainer / Testimonials | Informational placeholders (`[COACH_NAME]`, `[COACH_CREDENTIALS]`, `[MEMBER_QUOTE]`) |

---

## 3. Navigation & Layout Shells

### 3.1 Public Marketing Shell (`Home`, `About`, `Membership Plans`, `Contact`)
- **Desktop Header (`>=1024px`):** Sticky `surface-container-low` bar (`max-w-7xl`). Brand link left; primary nav center (`Home`, `About`, `Membership Plans`, `Contact` — `Facilities` may be an in-page section anchor rather than a separate route); auth actions right:
  - **Visitor:** `Log In` + `Sign Up`
  - **Authenticated (`member`):** `Dashboard` + `Log Out` *(added beyond Stitch static HTML)*
  - **Authenticated (`staff`):** `Staff Verification` + `Log Out` *(added beyond Stitch static HTML)*
- **Mobile Header (`<1024px`):** Brand link + `44x44px` menu toggle opening `#mobile-nav-drawer` with all links and auth actions.
- **Footer:** 4-column grid (`max-w-7xl`) with brand summary, `Club` links, `Member Portal` links, copyright (`[GYM_BRAND_NAME]`), and `Payments secured by Razorpay`.

### 3.2 Auth Centered Shell (`Login`, `Register`, `Verify Email`, `Forgot Password`, `Reset Password`)
- Minimal top header (Brand logo + `Back to Home`), centered `max-w-md` `surface-container` card (`rounded-lg p-xl`), minimal single-line footer.

### 3.3 Member Portal Shell (`Member Dashboard`, `My Membership`, `Payment History`)
- **Desktop (`>=1024px`):** Fixed left sidebar (`lg:w-64` / `256px` — aligned with Stitch HTML; `fitforge_design_system.md` notes `260px`) with brand link, portal nav (`Overview`, `My Membership`, `Payment History`, `Explore Plans`), member name/email summary, and `Log Out` + fluid `<main>` (`max-w-6xl`).
- **Mobile/Tablet (`<1024px`):** Sticky top bar + collapsible portal nav drawer (must also show member name/email summary and `Log Out`).

### 3.4 Checkout Task-Flow Shell (`Checkout / Payment Result`)
- Contextual header (`Back to Plans`, centered logo, `Encrypted Checkout` lock indicator), `max-w-5xl` 12-column grid (7 cols order summary / 5 cols Razorpay trigger), no marketing footer.

### 3.5 Staff Verification Shell (`Staff Verification`)
- Minimal, protected workspace (`staff` role only): compact top bar with brand, `Staff Verification` badge, pending cancellation **in-page notification counter/bell**, staff identity, and `Log Out` (no Admin Dashboard sidebar or multi-page admin navigation).

---

## 4. Screen Specifications

### 4.1 Public Pages
- **Home (`/`):**
  1. Hero section with dark scrim, headline, summary placeholder, and CTAs (`Explore Memberships`, `Join Now`).
  2. Club Statistics 4-card grid (using placeholders until real metrics are provided).
  3. About preview 2-column block (`[GYM_STORY_PLACEHOLDER]`).
  4. Featured Facilities 3-card grid (`[FACILITY_1..3_PLACEHOLDER]`).
  5. Membership Plans 3-column preview (1 Month, 6 Months, 1 Year in INR `₹`, populated from backend API).
  6. **Trainer / Coaching Section (Confirmed Informational Only):** Placeholder coach bio + 3 coaching focus cards. **No booking, scheduling, or trainer management controls.**
  7. **Testimonials Section (Confirmed Informational Only):** 3-card placeholder member quotes.
  8. Contact summary / quick info block (`[GYM_ADDRESS]`, `[GYM_PHONE]`, `[GYM_PUBLIC_EMAIL]`).
- **About (`/about`):** Introduction hero, Mission & Vision 2-card grid, Facilities 3-card grid, and 4-card "Why Choose Us" summary (using approved/placeholder content).
- **Membership Plans (`/membership`):**
  - 3-column tier grid: **Monthly (1 Month)**, **Half-Yearly (6 Months)**, **Yearly (1 Year)** in **INR (`₹`)**.
  - Side-by-side comparison table (`overflow-x-auto` on mobile).
  - Unauthenticated click on `Select Plan` prompts login/registration (preserving intended plan selection); authenticated `member` proceeds to `/checkout`.
  - Includes **Loading** skeleton, **Empty** (no active plans), and **Error** (failed to load plans) states.
- **Contact (`/contact`):**
  - **Contact Info Display (Confirmed):** Card showing `[GYM_ADDRESS]`, `[GYM_PHONE]`, `[GYM_PUBLIC_EMAIL]`, `[STAFFED_HOURS]`, `[SOCIAL_LINKS]`.
  - **Working Contact Form (`Pending Decision`):** Present in Stitch HTML (`Full name`, `Email`, optional `Phone`, `Message`), kept behind feature/approval flag until recipient email and delivery method are confirmed.
  - **Embedded Map (`Pending Decision`):** Placeholder container only; no third-party map embed until location and provider are confirmed.

### 4.2 Authentication Pages
- **Register (`/register`):**
  - Fields: `Full Name`, `Email Address`, `Password` (with show/hide toggle), `Confirm Password` (and any owner-confirmed extra fields/Terms checkbox — **Pending Decision** on extra fields and `6` vs `8` min password length).
  - Success state explicitly instructs the user to **check their email and verify their account** (plus a `Resend Verification Email` action).
  - Handles duplicate email, validation errors, and network failures.
- **Verify Email (`/verify-email`):**
  - Handles token query parameter from verification email: `Verifying...` loading state, `Email Verified` success banner with `Continue to Log In` CTA, and `Invalid or Expired Link` error state with `Resend Verification Email` option.
- **Login (`/login` — Shared Member & Staff):**
  - Fields: `Email Address`, `Password` (show/hide toggle), **`Remember Me` checkbox** (`30 days` persistence when checked; `browser-session` when unchecked), and `Forgot password?` link.
  - Unverified email response offers clear explanation and `Resend Verification Email` action.
  - Role-based redirect: `member` → `/dashboard`, `staff` → `/staff/verify`.
- **Forgot Password (`/forgot-password`) & Reset Password (`/reset-password`):**
  - Request screen: email input → generic safe confirmation (`"If an account exists for this email, a reset link has been sent"`).
  - Reset screen: token validation + `New Password` / `Confirm Password` → confirms single-use time-limited reset and links back to `/login`.

### 4.3 Member Portal Pages (`member` role)
- **Member Dashboard (`/dashboard`):**
  - Greeting + membership summary card supporting all states:
    - **Active:** Plan name, `Active` badge, Start Date, Expiry Date, Remaining Days + progress bar, manual **`Renew Membership`** button (links to plan selection/checkout; early renewal stacks after current expiry), and **`View Digital QR Card`** button.
    - **Active + Queued Renewal:** Badge/banner showing upcoming queued plan and its scheduled start date (after current expiry).
    - **Active + Cancellation Pending / Approved:** Warning/info badge showing pending cancellation request or `"Ends on [Expiry Date]"`.
    - **Expired / Empty / Pending:** Clear explanation + `Purchase Membership` or `Renew Membership` CTA.
    - **Loading / Error:** Skeleton cards and retryable error banner.
  - Bottom 2-column grid: `Recent Payment Activity` (top rows + `View All`) and `Account Profile` (Name, Email, Member Role/Status).
- **My Membership (`/dashboard/membership`):**
  - Full current membership details (Plan, Duration in months/year, Status, Start Date, Expiry Date, Queued Renewal card if present).
  - **Digital Membership Card & QR Code:** Displayed when membership is active (including `cancelled_at_period_end` while still within paid period); shows member name, plan, expiry date, scannable QR code encoding signed/opaque verification token, and human-readable fallback code.
  - **Cancellation Request Interface (Confirmed):**
    - Active paid memberships without a pending request show a `Request Cancellation` button opening an inline/modal confirmation with optional reason.
    - Enforces **at most one pending cancellation request per membership**.
    - While `pending`, displays a warning banner (`Cancellation Request Pending Staff Review`) with a **`Withdraw Request`** button.
    - When `approved`, displays `"Cancellation Approved — Access remains active until [End of Paid Period]"`.
    - When `rejected`, displays `"Cancellation Request Rejected"` with membership remaining active.
  - **Previous Membership Records Table:** Historical memberships (`Completed`, `Expired`, `Cancelled`).
- **Payment History (`/dashboard/payments`):**
  - Table of member's own Razorpay transactions: Reference/Order ID, Plan Name, Date, Amount (`₹` in `Spline Sans Mono`), Status pill (`Paid`, `Pending`, `Failed`, `Cancelled`, `Refunded`).
  - Populated, Empty, Loading skeleton, and Error states.
  - *(Note: Stitch's `View Invoice` button is marked optional/pending decision until receipt format is approved.)*

### 4.4 Checkout / Payment Result (`/checkout`)
- Left column: Selected Plan summary (Name, Duration `1 Month` / `6 Months` / `1 Year`, Purchase Type `New` or `Early Renewal — starts after [Current Expiry]`, Authoritative Backend Price in `INR ₹`, plus `[TAX_LINE_PENDING]`).
- Right column: Razorpay info card + `Continue to Payment` CTA (triggers backend order creation, then opens official Razorpay Checkout modal overlay—not embedded inside the card).
- **Explicit Result States (PRD §11):**
  - `Ready`: Order review before opening Razorpay.
  - `Pending`: Waiting for server signature/webhook verification (no refresh prompt).
  - `Success`: Shown **only** after backend verification succeeds; displays activated/queued dates and `Go to Dashboard` CTA.
  - `Cancelled`: User dismissed/cancelled Razorpay Checkout; clearly states no activation occurred, with `Retry Payment`.
  - `Failed`: Payment or verification failed; displays safe reason and `Retry Payment`.

### 4.5 Staff Verification Interface (`/staff/verify`, `staff` role only)
- **Minimal, Protected Single-Workspace Design:**
  - **In-Page Notification Banner / Pill:** Live count of pending cancellation requests; clicking scrolls/focuses the pending review list; updates automatically upon approval or rejection.
  - **Section 1 — Member QR Verification:**
    - Camera QR scanner toggle + manual token/code lookup input + `Verify Pass` button.
    - Verification Result Card: clear icon + status badge (`Valid — Access Granted`, `Expired`, `Invalid / Revoked`, `Not Found`), member name, plan name, start/expiry dates, and cancellation-at-period-end notice if applicable.
    - Compact **Recent QR Verification History** table (Timestamp, Member, Plan, Result, Verified By).
  - **Section 2 — Minimal Cancellation Request Management:**
    - List/table of pending cancellation requests (Member Name, Email, Plan, Paid Period End Date, Requested Date, Optional Reason).
    - Inline **`Approve`** (sets effective end = current paid period end, sends approved email, clears notification) and **`Reject`** (keeps membership active, sends rejected email, clears notification) actions with confirmation prompt.

---

## 5. Responsive Behavior & UI States Summary

| Breakpoint | Public Layout | Portal / Staff Layout | Tables |
|---|---|---|---|
| Desktop (`>=1024px`) | 12-col (`max-w-7xl`), horizontal nav | Fixed `256px` sidebar + `max-w-6xl` main | Full width |
| Tablet (`768px–1023px`) | Stacked hero/grids, hamburger drawer | Sticky top bar + slide-down drawer | Horizontal scroll (`overflow-x-auto`) |
| Mobile (`<768px`) | Single-column stacks, `48px` section padding | Single-column cards, full-width CTAs | Horizontal scroll (`min-w-[480px..820px]`) |

Every data-driven route must implement **Loading**, **Empty**, **Error** (API/network failure), **Unauthorized / Session Expired** (redirect to `/login` with clear banner), and **Success** states without displaying success prior to server confirmation.
