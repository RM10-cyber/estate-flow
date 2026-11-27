# EstateFlow

A MERN real estate platform for Kenya. Visitors browse and search properties without an account; registered users book viewings (with an optional M-Pesa viewing fee), make offers and save favourites; agents manage their own listings and viewing requests; admins see analytics, manage users and download CSV/PDF reports.

![Home](docs/screenshots/01-home-hero.png)

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Demo logins](#demo-logins)
- [Demo guide: emails and M-Pesa](#demo-guide-emails-and-m-pesa)
- [API](#api-prefix-api)
- [Tests](#tests)
- [Screenshots](#screenshots)
- [Checklist](#checklist)

## Features

**Guests (no account)**
- Animated home page (intro hero, creativity wheel, photo story) with a quick search and featured homes
- Properties list with keyword search, filters (city, type, status, bedrooms, price range), sorting and pagination; filters live in the URL so results can be shared
- Property details: photo gallery, facts, amenities, agent card and free viewing slots
- About, Contact (public form, saved as a general inquiry and emailed to the admin) and a 404 page
- Clicking **Book a viewing**, **Make an offer** or the **heart** sends the guest to `/login?redirect=/properties/<id>&action=viewing|purchase|favorite`. After logging in or registering they return to the same property and the right form opens with their choices kept.

**Users** (role `user`, every new registration)
- Book a viewing: date picker, only free slots in working hours, no past dates, one booking per slot
- Optional viewing fee paid with M-Pesa STK push (mock mode by default)
- "I'm interested in buying" with an optional offer amount
- Favourites
- Dashboard: viewings with status, payment receipt and cancel; purchase interests; favourites; profile and password

**Agents** (promoted by an admin)
- Create, edit and delete their own listings (photos, amenities, featured flag)
- Confirm, decline or complete viewing requests for their listings (a viewing with a fee can only be confirmed once paid)
- See and update purchase interests on their listings

**Admins**
- Analytics: totals, offers value, viewing-fee revenue and Recharts charts (viewings per month, by status, listings by city and type)
- Users table with search, role change and delete
- All listings, all viewings, all inquiries
- CSV and PDF reports for properties, viewings and inquiries with date and status filters

**Across the app**
- JWT in an httpOnly cookie, bcrypt (cost 12), role checks on the server (`protect`, `authorize`) and in the client (`ProtectedRoute`)
- helmet, CORS limited to the client origin, rate limiting on auth routes, input sanitising, express-validator on every write route
- Client and server validation with field-level errors, toasts, loading, empty and error states
- Emails (welcome, password reset, viewing requested / confirmed / declined / cancelled, 24 h reminder by `node-cron`, offer alerts, payment received). An email failure is logged and never breaks the request.
- Responsive from 390 px phones to 1440 px desktops

## Tech stack

| Part | Technologies |
|---|---|
| Frontend | React 18, Vite, React Router, Context API (AuthContext, ToastContext), axios, Tailwind CSS, Recharts, GSAP (home animations), @fontsource Inter / Inter Tight / Newsreader |
| Backend | Node.js, Express, Mongoose, bcryptjs, jsonwebtoken, express-validator, helmet, cors, express-rate-limit, cookie-parser, morgan, nodemailer, node-cron, pdfkit, json2csv, axios (Daraja) |
| Database | MongoDB Atlas |

## Project structure

```
estate-flow/
  backend/
    config/        env config, database connection
    models/        User, Property, Viewing, Inquiry
    controllers/   request handlers (routes -> controllers -> models)
    routes/        express routers
    middleware/    auth (protect/authorize), rate limits, sanitising, validation (validators/), errors
    utils/         email + templates, M-Pesa, slots, tokens, asyncHandler, ApiError
    jobs/          24 h viewing reminder (node-cron)
    seed/          demo data
    tests/         end-to-end API test suite
    server.js, app.js
  frontend/
    public/images/ local property and page photos
    src/
      components/  layout (nav, footer), home (animated sections), property, dashboard, payment, auth, ui
      pages/       Home, Properties, PropertyDetails, Login, Register, Forgot/Reset password, About, Contact, NotFound, dashboard/*
      context/     AuthContext, ToastContext
      services/api.js, utils/
  docs/screenshots/
```

The root `package.json` only holds convenience scripts (`npm run dev`, `npm run seed`, `npm test` run the backend scripts). All dependencies live in `backend/` and `frontend/`.

## Setup

Requirements: Node.js 20+ and a MongoDB Atlas cluster (or local MongoDB).

**1. Backend** (http://localhost:5000/api)

```bash
cd backend
npm install
cp .env.example .env      # fill in MONGO_URI, JWT_SECRET and the email settings
npm run seed              # WARNING: deletes users, properties, viewings and inquiries, then loads demo data
# or
npm run seed:demo         # keeps existing data and adds the demo accounts and listings if they are missing
npm run dev
```

**2. Frontend** (http://localhost:5173), in a second terminal

```bash
cd frontend
npm install
npm run dev
```

In development Vite proxies `/api` to `http://localhost:5000`, so the auth cookie is same-origin and `frontend/.env` can stay empty. Production build: `npm run build` (output in `frontend/dist`).

## Environment variables

Both folders have an `.env.example`. Real `.env` files are git-ignored and must never be committed.

### `backend/.env`

| Variable | Purpose |
|---|---|
| `PORT` | API port (default `5000`) |
| `NODE_ENV` | `development` or `production` (production: secure cookies, `sameSite=none`) |
| `CLIENT_URL` | Frontend origin(s) allowed by CORS, comma separated (default `http://localhost:5173`) |
| `MONGO_URI` | MongoDB connection string |
| `MONGO_DB_NAME` | Optional: overrides the database name in `MONGO_URI` |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | JWT signing secret and lifetime (default `1d`) |
| `COOKIE_SAMESITE`, `RATE_LIMIT_AUTH_MAX` | Optional cookie and auth rate-limit overrides |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Gmail SMTP: `smtp.gmail.com`, `587`, `false` (port 587 upgrades to TLS with STARTTLS) |
| `SMTP_USER`, `SMTP_PASS` | Gmail address and a 16-character Google **App Password** (not the Gmail password). Without them emails are printed, not sent |
| `EMAIL_FROM`, `ADMIN_EMAIL` | Sender (must be the `SMTP_USER` address for Gmail); address for admin copies (defaults to `SMTP_USER`) |
| `EMAIL_TRANSPORT` | `log` prints emails to the console instead of sending (tests use `memory`) |
| `VIEWING_FEE` | Viewing fee in KES paid with M-Pesa; `0` = free viewings, no payment step |
| `VIEWING_START_HOUR`, `VIEWING_END_HOUR`, `VIEWING_SLOT_MINUTES`, `VIEWING_TZ_OFFSET` | Viewing slots (default 09:00 to 17:00, 60 min, `+03:00`) |
| `VIEWING_CLOSED_WEEKDAYS`, `VIEWING_MAX_DAYS_AHEAD` | Optional: closed weekdays (default Sunday) and how far ahead bookings are allowed |
| `ENABLE_CRON` | Hourly 24 h reminder job (on by default) |
| `MPESA_MOCK` | `true` (default, keep it for the demo): simulated STK push confirmed after 3 s, no money moves. `false`: real Daraja sandbox |
| `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY` | Daraja sandbox credentials (real mode) |
| `MPESA_CALLBACK_URL` | Public callback URL, e.g. `https://<your-ngrok-domain>/api/payments/callback` (real mode). Daraja ignores callback URLs containing "mpesa" |
| `MPESA_CALLBACK_TOKEN`, `MPESA_PAY_WINDOW_MINUTES`, `MPESA_MOCK_DELAY_MS`, `MPESA_ENV` | Optional: callback secret, minutes an unpaid booking holds its slot (30), mock delay, `sandbox` or `production` |

### `frontend/.env`

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Leave empty in development. Set only when the API is on another origin, e.g. `https://estateflow-api.onrender.com/api` |
| `VITE_API_PROXY` | Dev only: where Vite proxies `/api` (default `http://localhost:5000`) |

## Demo logins

After `npm run seed` or `npm run seed:demo`. Password for every account: **`Password123!`**

| Role | Name | Email |
|---|---|---|
| admin | Amina Odhiambo | `roy.mvuemba.m@gmail.com` |
| agent | Brian Kamau | `xtremenoob2pro@gmail.com` |
| agent | Grace Wanjiru | `roymvuemba10+agent2@gmail.com` |
| user (client) | David Mwangi | `rayshfordz@gmail.com` |
| user (client) | Faith Achieng | `roymvuemba10+user2@gmail.com` |

The addresses are real inboxes so emails can be shown in a demo. `+agent2` and `+user2` are Gmail plus-addresses: they arrive in the `roymvuemba10@gmail.com` inbox. Seeding never sends an email.

The seed also creates 15 listings in Nairobi, Mombasa, Kisumu, Nakuru, Naivasha and Eldoret with local photos, plus viewings and inquiries in every status.

## Demo guide: emails and M-Pesa

**Emails: Gmail SMTP for the demo.** `smtp.gmail.com`, port `587` with STARTTLS (`SMTP_SECURE=false`). `SMTP_PASS` is a 16-character Google **App Password** (create it at myaccount.google.com/apppasswords after turning on 2-Step Verification); your normal Gmail password does not work. Put the Gmail address and its App Password in `SMTP_USER` / `SMTP_PASS` and restart the backend; the startup log says `Email: SMTP login OK` (or why it failed). Emails go to the real inboxes of the demo accounts. Try: register a new account (welcome), "Forgot password" (reset link), book a viewing as the client (confirmation to the client, alert to the agent, admin copy), then log in as the agent and confirm it (viewing confirmed, to the client). The first emails from a new sender can land in Spam, and Gmail allows about 500 emails a day. If sending fails, the request still succeeds and the error is logged. For an offline demo, `EMAIL_TRANSPORT=log` prints emails instead of sending.

**Emails: Mailtrap for development.** To catch every email in a test inbox without delivering anything, comment the Gmail lines in `backend/.env` and use the Mailtrap sandbox SMTP instead (`SMTP_HOST=sandbox.smtp.mailtrap.io`, `SMTP_PORT=2525`, and the username and password from Mailtrap's *Email Testing* inbox). Both setups are in `backend/.env.example`. Tests always use an in-memory transport and seeding never sends email.

**M-Pesa viewing fee.** There is no deposit; M-Pesa is used only for the optional viewing fee (`VIEWING_FEE`, e.g. `500`). "Book a viewing" then has two steps: choose a slot, then **Pay viewing fee with M-Pesa**. The viewing is created as `requested` with the fee `pending` and holds the slot for 30 minutes; the Daraja callback marks it `paid` with the receipt number. Only then is the agent emailed, and only a paid viewing can be confirmed. "Pay later" leaves a **Pay fee** button in *My viewings*.

- **Mock mode** (`MPESA_MOCK=true`, default): no network and no money. Payment is confirmed 3 s after you submit. A phone number ending in `000` simulates the customer cancelling the prompt.
- **Real sandbox** (`MPESA_MOCK=false`): add the Daraja keys and passkey, run `ngrok http 5000`, set `MPESA_CALLBACK_URL=https://<your-ngrok-domain>/api/payments/callback` (not `/api/mpesa/...`: Daraja ignores callback URLs containing "mpesa"), restart the backend and pay with a Safaricom number. The STK prompt appears on the phone. If the sandbox misbehaves during a demo, set `MPESA_MOCK=true` and restart.

Code: `backend/utils/mpesa.js` (OAuth token, STK push, callback, mock), `POST /api/viewings/:id/pay`, `backend/routes/payments.js`, `frontend/src/components/payment/MpesaPay.jsx`.

## API (prefix `/api`)

Responses are `{ success, data | message, errors?, pagination? }`. Auth uses an httpOnly cookie (`token`); a `Bearer` header also works for Postman.

| Method & path | Access | Notes |
|---|---|---|
| `POST /auth/register` | public | always creates role `user`; sends the welcome email; logs in |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | public / public / logged in | |
| `POST /auth/forgot-password`, `PUT /auth/reset-password/:token` | public | SHA-256 of the token stored, 10 min, single use |
| `GET /properties` | public | `q, city, type, status, minPrice, maxPrice, bedrooms, bathrooms, featured, agent (id or me), sort, page, limit` |
| `GET /properties/filters`, `GET /properties/:id` | public | |
| `GET /properties/:id/availability?date=YYYY-MM-DD` | public | free, booked and past slots |
| `POST /properties` | agent, admin | |
| `PUT /properties/:id`, `DELETE /properties/:id` | owner agent, admin | |
| `POST /viewings` | logged in | `property, date, timeSlot, message`; 409 if the slot is taken |
| `GET /viewings`, `GET /viewings/:id` | logged in | user: own, agent: theirs, admin: all |
| `PUT /viewings/:id/status` | assigned agent, admin | `confirmed`, `declined`, `completed` |
| `PUT /viewings/:id/cancel` | booking user, admin | |
| `POST /viewings/:id/pay` | booking user | `phone` (07XX, 01XX or 254...); sends the STK push |
| `POST /payments/callback` (alias `/mpesa/callback`) | Safaricom | marks the fee paid or failed; unknown or duplicate callbacks are ignored |
| `POST /inquiries` | public (`type=general`), logged in (`type=purchase`) | purchase: `property, message, offerAmount?` |
| `GET /inquiries`, `GET /inquiries/:id` | logged in | scoped by role |
| `PUT /inquiries/:id/status` | listing agent, admin | `new`, `contacted`, `closed` |
| `DELETE /inquiries/:id` | author, admin | |
| `GET /users/favorites`, `POST` / `DELETE /users/favorites/:propertyId` | logged in | |
| `PUT /users/me`, `PUT /users/me/password` | logged in | |
| `GET /admin/stats` | admin | dashboard analytics |
| `GET /admin/users`, `PUT /admin/users/:id/role`, `DELETE /admin/users/:id` | admin | an admin cannot change or delete their own account |
| `POST /admin/jobs/reminders` | admin | run the 24 h reminder job now |
| `GET /reports/:entity?format=csv\|pdf&from&to&status&type` | admin | entity: `properties`, `inquiries`, `viewings` |

## Tests

```bash
cd backend
npm test
```

`backend/tests/run-tests.js` starts the real app in-process against a **separate** database (`estate-flow-test`, override with `TEST_DB_NAME`), seeds it and runs 145 checks over every endpoint: register, login and password reset (expired and reused links), 401 for guests and 403 for the wrong role, validation errors, search and filters, double-booked and past slots, the reminder job, CSV and PDF reports, the M-Pesa fee flow (mock STK push, callback, duplicate and unknown callbacks, cancelled prompt, slot release) and an email failure that must not crash a request. Emails are captured in memory, not sent. The runner refuses to use the database named in `MONGO_URI`.

The frontend was tested in the browser (Playwright with Edge) as a guest, user, agent and admin at 390, 768 and 1440 px: every page and dashboard with no horizontal overflow and no console errors, the guest to login to same-property flow for viewing, offer and favourite, booking and paying in mock mode, agent listing create / edit / delete and confirm / decline, admin role change and report downloads, client and server form errors, and 401 / 403 on protected APIs.

## Screenshots

| | |
|---|---|
| ![Home story](docs/screenshots/02-home-story.png) | ![Properties](docs/screenshots/03-properties.png) |
| Home: StudioStory section | Properties with filters |
| ![Details](docs/screenshots/04-property-details.png) | ![Book a viewing](docs/screenshots/05-book-viewing.png) |
| Property details | Book a viewing (date and free slots) |
| ![User dashboard](docs/screenshots/07-user-dashboard.png) | ![Agent dashboard](docs/screenshots/08-agent-dashboard.png) |
| User dashboard | Agent dashboard |
| ![Admin dashboard](docs/screenshots/09-admin-dashboard.png) | ![Mobile details](docs/screenshots/10-details-mobile.png) |
| Admin analytics | Property details at 390 px |

| ![M-Pesa](docs/screenshots/06-mpesa-pay-mobile.png) | ![Properties mobile](docs/screenshots/12-properties-mobile.png) | ![Admin mobile](docs/screenshots/11-admin-mobile.png) |
|---|---|---|
| M-Pesa viewing fee (mobile) | Properties (mobile) | Admin (mobile) |

## Checklist

- [x] Guests can browse and search without an account; login only when booking a viewing / buying / favouriting, then returns to the same property
- [x] JWT login/register, bcrypt
- [x] Role-based access (user, agent, admin)
- [x] 3+ related collections (User, Property, Viewing, Inquiry)
- [x] Full CRUD
- [x] User dashboard + admin analytics dashboard
- [x] Search and filtering
- [x] Reports (CSV/PDF)
- [x] Email on registration + password reset (+ inquiry alert)
- [x] Client AND server validation
- [x] Mobile responsive, clean UI
- [x] M-Pesa (bonus): viewing fee via STK push, mock mode by default, real Daraja sandbox with ngrok
- [x] README with setup, env vars, demo logins, screenshots; `.env.example` files; clean GitHub repo
