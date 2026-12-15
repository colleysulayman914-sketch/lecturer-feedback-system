# Lectern: Lecturer Feedback System

Lectern is a full-stack web app where **students log in and rate their lecturers' performance**. They score each lecturer from 1 to 5 on clarity, engagement, preparation, support and overall, and can add a comment.
**Lecturers** see their results as averages, score distributions and anonymous comments.
**Admins** manage modules, assign lecturers and manage accounts.

> Final project, Full-Stack Web Application. Built with Node.js, Express, PostgreSQL and vanilla HTML, CSS and JS.

**Live demo:** https://lecturer-feedback-system.vercel.app (frontend on Vercel)
**API:** https://lecturer-feedback-system.onrender.com/api/health (backend on Render; the free plan sleeps when idle, so the first request can take about a minute)

---

## Features

| Role | Can do |
| --- | --- |
| **Student** | Register, log in, see modules, give feedback (5 criteria + comment), edit or delete own feedback while the module is open |
| **Lecturer** | See overall averages, per-criterion bars, score distribution and **anonymous** comments for the modules they teach |
| **Admin** | Overview of all results; create, edit and delete modules (assign lecturer, open/close feedback); create, edit and delete accounts |

- One feedback entry per student per module, enforced by a database `UNIQUE` constraint.
- Anonymous by design: report endpoints never select student IDs or names.
- Responsive UI with no CSS framework. The styles are hand-written and follow [CSS Guidelines](https://cssguidelin.es/) (ITCSS layers, BEM naming) on top of `normalize.css`.
- Accessible: real `<label>`s, keyboard-usable star ratings (radio inputs), focus styles, ARIA tabs, `prefers-reduced-motion` support.

## Tech stack

- **Backend:** Node.js 20+, Express 5, PostgreSQL (`pg`), bcryptjs, JSON Web Tokens, zod validation, helmet, express-rate-limit, dotenv
- **Frontend:** HTML5, CSS3 (custom), vanilla JavaScript ES modules, Fetch API
- **Tests:** Node's built-in test runner + Supertest (33 integration tests)
- **Tooling:** Docker Compose for local Postgres, Postman collection, nodemon

## Project structure

```
├── public/                  # Frontend (served by Express locally, by Vercel in production)
│   ├── index.html           # Landing page
│   ├── login.html, register.html
│   ├── student.html, lecturer.html, admin.html
│   ├── css/                 # normalize.css + settings / base / layout / components / utilities
│   └── js/
│       ├── api.js           # fetch wrapper (adds JWT, handles errors)
│       ├── session.js       # token storage + role-based page guard
│       ├── dom.js           # XSS-safe element builder h(), toast, helpers
│       ├── components.js    # shared UI (stars, bars, KPI tiles, comments)
│       ├── reports.js       # report view shared by lecturer + admin
│       └── pages/           # one module per page
├── src/
│   ├── app.js               # Express app (middleware, routes, static files)
│   ├── server.js            # starts the server, creates tables on boot
│   ├── config/              # env.js (dotenv), db.js (pg pool)
│   ├── controllers/         # auth, user, module, feedback, report
│   ├── middlewares/         # auth (JWT + roles), validate (zod), errorHandler
│   ├── models/              # SQL queries (always parameterised)
│   ├── routes/index.js      # all REST routes
│   ├── validators/          # zod schemas
│   ├── db/                  # schema.sql, init.js
│   └── utils/               # logger, HttpError
├── test/api.test.js         # integration tests
├── docs/lectern.postman_collection.json
├── docker-compose.yml       # local Postgres (+ test DB)
├── .github/workflows/keep-alive.yml  # cron: pings the API every 14 minutes
├── render.yaml              # Render blueprint (API + Postgres)
├── public/vercel.json       # Vercel config (/api proxy to Render + security headers)
└── netlify.toml             # Netlify alternative
```

## Getting started (local)

**Prerequisites:** Node.js 20+ and Docker Desktop. You can use any PostgreSQL instead of Docker.

```bash
git clone <your-repo-url> lectern && cd lectern
npm install
cp .env.example .env          # then set JWT_SECRET to a long random string
docker compose up -d          # Postgres on localhost:5433 (dev + test databases)
npm run db:init               # creates the tables
npm run dev                   # http://localhost:4000
```

### First admin account

The database starts empty. Students can sign up themselves, but lecturers and admins are created by an admin,
so create the first admin once: edit the name, email and password in [`docs/seed-admin.sql`](docs/seed-admin.sql), then run it:

```bash
docker compose exec -T db psql -U feedback -d feedback < docs/seed-admin.sql
```

Log in with that account and add lecturers, students and modules from the admin dashboard.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start with auto-reload (nodemon) |
| `npm start` | Start in production mode |
| `npm run db:init` | Create tables if missing (`-- --reset` drops them first) |
| `npm run db:reset` | **Drop** all tables and recreate them empty |
| `npm test` | Run the integration tests against `TEST_DATABASE_URL` |

### Environment variables

See [`.env.example`](.env.example). The important ones are:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `DATABASE_SSL` | `true` for hosted databases that require SSL |
| `JWT_SECRET` | Secret used to sign login tokens (long and random) |
| `TEST_DATABASE_URL` | Separate database used by `npm test` |
| `CORS_ORIGINS` | Comma-separated allowed origins. Only needed if the frontend calls the API cross-origin |
| `STUDENT_EMAIL_DOMAIN` | Optional: only allow sign-ups from e.g. `uni.edu` |

## REST API

Base URL: `/api`. Send JSON, and send `Authorization: Bearer <token>` on protected routes.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | public | Create a student account and return a token |
| POST | `/auth/login` | public | Log in and return a token and the user |
| GET | `/auth/me` | any | Current user |
| GET | `/modules?page=` | any | Paged. Students get their feedback status (to-do first) and `counts`; lecturers get only their own modules |
| GET | `/modules/:id` | any | One module |
| POST | `/modules` | admin | Create a module |
| PUT | `/modules/:id` | admin | Update a module (title, lecturer, open/closed, …) |
| DELETE | `/modules/:id` | admin | Delete a module (its feedback cascades) |
| GET | `/feedback/mine` | student | Own feedback |
| POST | `/feedback` | student | Give feedback (once per module, module must be open) |
| PUT | `/feedback/:id` | student (owner) | Edit own feedback |
| DELETE | `/feedback/:id` | owner / admin | Delete feedback |
| GET | `/reports/summary?page=` | lecturer / admin | Paged averages per module, plus totals over all modules |
| GET | `/reports/modules/:id` | owning lecturer / admin | Criteria averages, distribution, first page of anonymous comments |
| GET | `/reports/modules/:id/comments?page=` | owning lecturer / admin | Paged anonymous comments |
| GET | `/users?role=&page=` | admin | Paged list of accounts, optionally one role |
| POST | `/users` | admin | Create a student, lecturer or admin account |
| PUT | `/users/:id` | admin | Update an account (optionally reset the password) |
| DELETE | `/users/:id` | admin | Delete an account |
| GET | `/health` | public | Health check |
| GET | `/cron/keep-alive` | public | Keep-alive ping (no database access), called every 14 minutes |

**Pagination:** list endpoints take `?page=1&limit=10` (both optional; `limit` is 1 to 100, default 10) and return the page plus
`"pagination": { "page": 1, "limit": 10, "total": 23, "totalPages": 3 }`. A page past the end is empty, not an error.

Errors are always JSON: `{ "error": "message", "details"?: [...] }`.

**Postman:** import [`docs/lectern.postman_collection.json`](docs/lectern.postman_collection.json). The login requests save the token automatically.

## Security

- **Password hashing:** bcrypt (12 rounds). Hashes are never returned by the API. Failed logins take the same time whether or not the email exists.
- **SQL injection:** every query is parameterised (`$1, $2…`); no SQL is built from user input.
- **XSS:** the frontend never puts user content into `innerHTML`. Everything goes through `textContent` (the `h()` helper in `dom.js`). A strict Content-Security-Policy (helmet, and Vercel headers) blocks inline scripts.
- **Input validation:** zod schemas on every body and param (types, lengths, 1 to 5 score range), plus database `CHECK` constraints.
- **Authorization:** JWT with role checks on every route. The user is re-loaded on each request, so deleted users and changed roles take effect immediately. Students can't pick their own role at sign-up.
- **Brute force:** login and register are rate-limited (20 requests per 15 minutes per IP).
- **Other:** helmet security headers, 20 kb JSON body limit, no stack traces in production, open-redirect-safe `?next=` handling, HTTPS on Render and Vercel.

## Deployment

### Backend on Render

1. Push this repo to GitHub.
2. In Render, go to **New → Blueprint**, select the repo, and Render reads [`render.yaml`](render.yaml). This creates the web service and a free Postgres database, generates `JWT_SECRET`, and wires up `DATABASE_URL`.
3. Tables are created automatically on first boot. To create the **first admin**, edit the name, email and password in [`docs/seed-admin.sql`](docs/seed-admin.sql) and run it in your database's SQL editor (e.g. Neon). Running it again does nothing. That admin then adds lecturers, students and modules from the dashboard.
4. Your app is live at `https://<service>.onrender.com`. Express also serves the frontend there.

### Keeping the free API awake

Render's free plan puts the API to sleep after 15 minutes without requests, and the next visitor then waits up to a minute. Two things ping `GET /api/cron/keep-alive` every 14 minutes to prevent that:

1. **The API itself** ([`src/jobs/keepAlive.js`](src/jobs/keepAlive.js)). On Render it reads its public URL from `RENDER_EXTERNAL_URL` and starts automatically. Set `KEEP_ALIVE=false` to turn it off.
2. **A GitHub Actions cron** ([`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml)) as a backup that also wakes the API if it ever fell asleep. Run it by hand from the repo's **Actions** tab. GitHub can start scheduled runs a few minutes late, and pauses them after 60 days without commits.

The endpoint never touches the database, so the Neon database can still pause when nobody is using the app. An instance that never sleeps uses about 744 of Render's 750 free hours a month, so keep only one free service awake per Render account.

### Frontend on Vercel

The frontend is the static `public/` folder. [`public/vercel.json`](public/vercel.json) rewrites `/api/*` to the Render URL, so the browser talks to a single HTTPS origin (no CORS setup needed). It also sets the security headers.

1. In Vercel, import the GitHub repo.
2. In **Project Settings → Build and Deployment**, set **Root Directory** to `public`. This matters: at the repo root, Vercel ignores `public/vercel.json` and detects the Express API, so `/api` returns 404.
3. Leave the framework preset as **Other** with no build command. Every push to `main` then deploys automatically.

To deploy by hand from the CLI instead:

```bash
cd public
vercel build --prod
vercel deploy --prebuilt --prod
```

### Alternative: Netlify

[`netlify.toml`](netlify.toml) does the same for Netlify: it publishes `public/` and proxies `/api/*` to Render.

## Testing

```bash
docker compose up -d
npm test
```

46 integration tests cover registration and login, hashing, role permissions, module CRUD, the feedback rules (one per module, 1 to 5 range, closed modules, ownership), anonymity of reports, admin user management, pagination and the keep-alive cron.

## Possible improvements

- Enrolments, so students only see the modules they take
- Feedback windows with start and end dates per module
- CSV export of reports for admins
- Password reset by email
