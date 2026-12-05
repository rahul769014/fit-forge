# Fit Forge — Gym Membership Website

Full-stack gym membership management application built with **MongoDB**, **Express.js**, **React.js (Vite)**, **Node.js**, **Tailwind CSS**, and **Razorpay**.

> **Current Status:** MVP Implemented & Production-Ready (Vercel Frontend + Render Backend).  
> See [prd.md](./prd.md) for product requirements and [design-preference/](./design-preference) for the Google Stitch UI/UX references.

---

## Project Structure

```text
Fit Forge/
├── frontend/                 # React + Vite + Tailwind CSS client
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/       # common/, layout/, ui/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/            # Home/, About/, Membership/, Contact/, Auth/, Dashboard/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── backend/                  # Node.js + Express.js API server
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   └── server.js
├── design-preference/        # Google Stitch UI/UX reference exports
├── prd.md                    # Product Requirements Document
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** (v20+ recommended; verified with v26.13.0)
- **npm** (verified with v11.20.0)
- **MongoDB Atlas** (or local MongoDB URI) — needed in later database phases
- **Razorpay** test credentials — needed in later payment phases

---

## Environment Setup

1. Copy the example environment files (never commit real `.env` files):

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

2. Fill in `backend/.env` and `frontend/.env` as needed.

### Backend (`backend/.env.example`)
- `NODE_ENV` — `development` or `production`
- `PORT` — Backend HTTP port (default `5000`)
- `MONGODB_URI` — MongoDB Atlas connection string
- `CLIENT_URL` / `FRONTEND_URL` — Allowed frontend origin(s) for CORS with credentials (default `http://localhost:5173`)
- `APP_BASE_URL` — Frontend base URL used in password-reset email links (default `http://localhost:5173`)
- `JWT_SECRET` — Secret used for signing `HttpOnly` JWT cookies
- `JWT_EXPIRES_SESSION` / `JWT_EXPIRES_REMEMBER` — Token expiry (`24h` / `30d`)
- `MIN_PASSWORD_LENGTH` — Minimum password length (default `8`)
- `BREVO_API_KEY` — Brevo v3 HTTPS API key (recommended on Render)
- `EMAIL_FROM` — Verified sender address (e.g. `Fit Forge <sender@example.com>`)
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` — Optional SMTP fallback credentials
- `STAFF_NOTIFICATION_EMAIL` — Staff email for cancellation alerts
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` — Razorpay test/checkout and webhook secrets

### Frontend (`frontend/.env.example`)
- `VITE_API_BASE_URL` — Backend API base URL (default `http://localhost:5000/api`)
- `VITE_RAZORPAY_KEY_ID` — Public Razorpay Key ID (for Razorpay Checkout modal)

---

## Running the Project

### Backend
```powershell
cd backend
npm.cmd install
npm.cmd run dev
```

### Frontend
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

> **Windows PowerShell note:** If `npm` is blocked by execution policy (`npm.ps1`), use `npm.cmd` instead.
