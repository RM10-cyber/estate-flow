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
| `VIEWING_FEE` | Viewing fee in KES (`0` = free viewings) |
| `VIEWING_START_HOUR`, `VIEWING_END_HOUR`, `VIEWING_SLOT_MINUTES`, `VIEWING_TZ_OFFSET` | Viewing slots (default 09:00-17:00, 60 min, +03:00) |
| `ENABLE_CRON` | Hourly viewing-reminder job (on by default, off in tests) |
| `MPESA_*` | Daraja sandbox credentials |

Emails never crash a request: if sending fails, it is logged and the request continues.

### Demo logins (after `npm run seed`)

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

## Tests

```bash
cd backend
npm test
```

The script (`backend/tests/run-tests.js`) starts the real app in-process against a **separate** database (`estate-flow-test`, override with `TEST_DB_NAME`), seeds it, and runs about 130 checks over every endpoint: auth and reset flows, 401/403 role checks, validation errors, search and filters, double-booked and past slots, the reminder job, CSV/PDF reports and an email failure that must not crash a request. Emails are captured in memory, not sent. It refuses to run against the database named in `MONGO_URI`. Set `REPORT_OUT_DIR` to keep the generated sample reports.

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
- [ ] M-Pesa (bonus)
- [ ] README with screenshots; frontend `.env.example`
