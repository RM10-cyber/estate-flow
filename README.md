# EstateFlow

A MERN real estate platform. Guests browse and search properties; registered users book viewings, make offers and save favourites; agents manage their listings and viewings; admins see analytics, manage users and download reports.

```
estate-flow/
  backend/   Express + MongoDB API  (config, models, controllers, routes, middleware, utils, jobs, seed, tests)
  frontend/  React client
```

## Backend setup

Requirements: Node.js 20+, a MongoDB Atlas cluster (or local MongoDB).

```bash
cd backend
npm install
cp .env.example .env      # then fill in MONGO_URI, JWT_SECRET and email settings
npm run seed              # WARNING: replaces users/properties/inquiries/viewings in that database
npm run seed:demo         # or: keep existing data, add the demo accounts/listings only if missing
npm run dev               # http://localhost:5000/api
```

From the repo root, `npm run dev`, `npm run seed` and `npm test` run the same backend scripts.

### Environment variables (`backend/.env`)

| Variable | Purpose |
|---|---|
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `MONGO_DB_NAME` | Optional: overrides the database name in `MONGO_URI` |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | JWT signing secret and lifetime (default `1d`) |
| `CLIENT_URL` | Frontend origin(s) allowed by CORS, comma separated (default `http://localhost:5173`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Mailtrap/SMTP settings |
| `EMAIL_USER`, `EMAIL_PASS` | Gmail fallback (App Password) when `SMTP_HOST` is empty |
| `EMAIL_FROM`, `ADMIN_EMAIL` | Sender address; where admin copies/contact messages go |
| `EMAIL_TRANSPORT` | `log` prints emails instead of sending (`memory` is used by tests) |
| `VIEWING_FEE` | Viewing fee in KES paid with M-Pesa (`0` = free viewings, `500` for the demo) |
| `VIEWING_START_HOUR`, `VIEWING_END_HOUR`, `VIEWING_SLOT_MINUTES`, `VIEWING_TZ_OFFSET` | Viewing slots (default 09:00-17:00, 60 min, +03:00) |
| `ENABLE_CRON` | Hourly viewing-reminder job (on by default, off in tests) |
| `MPESA_MOCK` | `true` (default): simulated STK push, the payment is confirmed after 3 s (`MPESA_MOCK_DELAY_MS`) |
| `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_URL` | Daraja sandbox credentials and public callback URL (real mode only) |
| `MPESA_CALLBACK_TOKEN`, `MPESA_PAY_WINDOW_MINUTES` | Optional callback secret (`?token=`); minutes an unpaid booking holds its slot (30) |

Emails never crash a request: if sending fails, it is logged and the request continues.

### Demo logins (after `npm run seed` or `npm run seed:demo`)

Password for all: `Password123!`

| Role | Email |
|---|---|
| admin | admin@estateflow.com |
| agent | agent@estateflow.com, agent2@estateflow.com |
| user | user@estateflow.com, user2@estateflow.com |

## API (prefix `/api`)

Responses are `{ success, data | message, errors?, pagination? }`. Auth uses an httpOnly cookie (`token`); a `Bearer` header also works for Postman.

| Method & path | Access | Notes |
|---|---|---|
| `POST /auth/register` | public | always creates role `user`; sends welcome email; logs in |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | public / public / logged in | |
| `POST /auth/forgot-password`, `PUT /auth/reset-password/:token` | public | token: SHA-256 stored, 10 min, single use |
| `GET /properties` | public | `q, city, type, status, minPrice, maxPrice, bedrooms, bathrooms, featured, agent (id or me), sort (newest, oldest, price_asc, price_desc), page, limit` |
| `GET /properties/filters`, `GET /properties/:id` | public | |
| `GET /properties/:id/availability?date=YYYY-MM-DD` | public | free/booked/past slots |
| `POST /properties` | agent, admin | |
| `PUT /properties/:id`, `DELETE /properties/:id` | owner agent, admin | |
| `POST /viewings` | logged in | `property, date, timeSlot, message`; 409 if slot taken |
| `GET /viewings`, `GET /viewings/:id` | logged in | user: own, agent: theirs, admin: all |
| `PUT /viewings/:id/status` | assigned agent, admin | `confirmed`, `declined`, `completed` |
| `PUT /viewings/:id/cancel` | booking user, admin | |
| `POST /viewings/:id/pay` | booking user | `phone` (07XX/01XX/254...); sends the M-Pesa STK push for the viewing fee |
| `POST /mpesa/callback` | Safaricom | marks the viewing paid/failed; unknown or duplicate callbacks are ignored |
| `POST /inquiries` | public (`type=general`), logged in (`type=purchase`) | purchase: `property, message, offerAmount?` |
| `GET /inquiries`, `GET /inquiries/:id` | logged in | scoped by role |
| `PUT /inquiries/:id/status` | listing agent, admin | `new`, `contacted`, `closed` |
| `DELETE /inquiries/:id` | author, admin | |
| `GET /users/favorites`, `POST`/`DELETE /users/favorites/:propertyId` | logged in | |
| `PUT /users/me`, `PUT /users/me/password` | logged in | |
| `GET /admin/stats` | admin | dashboard analytics |
| `GET /admin/users`, `PUT /admin/users/:id/role`, `DELETE /admin/users/:id` | admin | |
| `POST /admin/jobs/reminders` | admin | run the 24h viewing reminder job now |
| `GET /reports/:entity?format=csv\|pdf&from&to&status&type` | admin | entity: `properties`, `inquiries`, `viewings` |

## Viewing fee with M-Pesa

When `VIEWING_FEE` is above 0, "Book a viewing" has two steps: choose a slot, then **Pay viewing fee with M-Pesa**. The viewing is created as `requested` with the fee `pending` and holds the slot for 30 minutes. The STK push goes to the user's phone, and the Daraja callback marks it `paid` with the M-Pesa receipt. Only then is the agent emailed (with an admin copy), and only a paid viewing can be confirmed. Users who choose "Pay later" get a **Pay fee** button in *My viewings*. Unpaid bookings are released automatically after the pay window.

- **Mock mode (default, `MPESA_MOCK=true`)**: no network. The pay endpoint returns a fake `CheckoutRequestID` and, 3 s later, feeds a Safaricom-shaped callback into the same handler, so the demo cannot fail. A phone number ending in `000` (e.g. `0712 345 000`) simulates the customer cancelling the prompt.
- **Real sandbox**: set `MPESA_MOCK=false`, the Daraja keys and passkey, run `ngrok http 5000`, and set `MPESA_CALLBACK_URL=https://<id>.ngrok-free.app/api/mpesa/callback`. Use the sandbox test number from the Daraja portal.

Code: `backend/utils/mpesa.js` (OAuth token, STK push, callback parsing, mock), `POST /api/viewings/:id/pay`, `routes/mpesa.js`; frontend `components/payment/MpesaPay.jsx`.

## Tests

```bash
cd backend
npm test
```

The script (`backend/tests/run-tests.js`) starts the real app in-process against a **separate** database (`estate-flow-test`, override with `TEST_DB_NAME`), seeds it, and runs about 145 checks over every endpoint: auth and reset flows, 401/403 role checks, validation errors, search and filters, double-booked and past slots, the reminder job, CSV/PDF reports, the M-Pesa fee flow (mock STK push, callback, duplicate/unknown callbacks, cancelled prompt, slot release) and an email failure that must not crash a request. Emails are captured in memory, not sent. It refuses to run against the database named in `MONGO_URI`. Set `REPORT_OUT_DIR` to keep the generated sample reports.

## Checklist

- [x] Guests can browse and search without an account (API side)
- [x] JWT login/register, bcrypt
- [x] Role-based access (user, agent, admin)
- [x] 3+ related collections (User, Property, Inquiry, Viewing)
- [x] Full CRUD
- [ ] User dashboard + admin analytics dashboard (API ready: `/admin/stats`)
- [x] Search and filtering
- [x] Reports (CSV/PDF)
- [x] Email on registration + password reset (+ inquiry alert)
- [ ] Client AND server validation (server done)
- [ ] Mobile responsive, clean UI
- [x] M-Pesa (bonus): viewing fee via STK push, mock mode by default
- [ ] README with screenshots; frontend `.env.example`
