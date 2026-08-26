# Yarn Accounts

A small bookkeeping app for a yarn/textile business: suppliers, yarn types,
purchases, payments and refunds, with a live per-supplier balance and account
history. Arabic and English UI with full right-to-left support.

- **Backend** — Spring Boot 4 (Java 25), Spring Data JPA, Spring Security, H2
- **Frontend** — Angular 22 (standalone components, signals), ngx-translate

## Features

- **Quick add** — record a purchase from plain names; the supplier or yarn type
  is created on the fly if new, in a single transaction
- **Suppliers, yarn types, purchases, payments, refunds** — full CRUD
- **Balances** — `totalPurchases − totalPaid − totalRefunded`, always computed
  live, never stored
- **Account history** — purchases, payments and refunds merged into one
  chronological ledger with a running balance, plus quantity bought per yarn type
- **Arabic / English** — every string translated, `dir="rtl"` layout mirroring,
  and per-field `dir="auto"` so Arabic data reads correctly in either UI language
- **Login** — session-based auth for a fixed set of users, passwords hashed with
  BCrypt

## Running it

Requires JDK 25 and Node 20+.

### Backend

```bash
cd backend
cp application-local.properties.example application-local.properties
# edit application-local.properties and set real usernames/passwords
./mvnw spring-boot:run
```

Serves `http://localhost:8080`. The accounts in
`application-local.properties` are created on first startup and their passwords
are hashed with BCrypt; the plaintext is never stored. That file is gitignored —
keep your credentials out of version control. Passwords can also come from
environment variables instead of the file:

```bash
USER1_PASSWORD='...' USER2_PASSWORD='...' USER3_PASSWORD='...' ./mvnw spring-boot:run
```

Seeding never overwrites an existing account, so changing a password in the file
after the first run has no effect. Delete the row from `APP_USER` (or delete
`data/backenddb.mv.db`) to re-seed.

### Frontend

```bash
cd frontend
npm install
npm start
```

Serves `http://localhost:4200` and expects the backend on port 8080. The API
base URL comes from `src/environments/environment.ts`; the production build
swaps in `environment.prod.ts`, which uses relative URLs for the single-origin
deployment above.

## Deploying

The deployed shape is **single-origin**: the Angular app is built into the Spring
Boot jar and served by it, so the browser talks to one host and `/api` is just a
path on it. That removes CORS entirely and avoids the cross-site cookie problems
that come with splitting the UI and API across domains.

```bash
cp .env.example .env     # set the database password and the three accounts
docker compose up -d --build
```

The app is then on `http://localhost:8080` (change `APP_PORT` to move it), with
Postgres in a second container and its data in the `db-data` volume.

### Before you expose it to the internet

- **Put HTTPS in front of it.** Terminate TLS at a reverse proxy (Caddy, nginx,
  Traefik) and forward to the app. The prod profile sets `Secure` on the session
  cookie, so over plain `http://` the browser will refuse to send it and nobody
  will stay logged in. That is deliberate — it fails closed rather than sending
  credentials in the clear. For a trusted LAN with no TLS, set
  `COOKIE_SECURE=false` in `.env`.
- **Set real passwords** in `.env`. Do not reuse the username as the password.
- **There is no rate limiting or account lockout.** With three accounts and a
  public address, add fail2ban or a proxy-level rate limit on `/api/auth/login`.
- **Back up the database.** `docker compose exec db pg_dump -U yarn yarn > backup.sql`

### Configuration

Every value below is an environment variable; defaults suit local development.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | – | Set to `prod` for Postgres + Flyway + secure cookies |
| `DATABASE_URL` | local H2 file | JDBC URL |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` | `sa` / empty | Database credentials |
| `PORT` | `8080` | HTTP port |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200` | Comma-separated; empty in prod (same-origin) |
| `COOKIE_SECURE` | `false` (`true` in prod) | Require HTTPS for the session cookie |
| `H2_CONSOLE_ENABLED` | `false` | The `/h2-console` SQL console; opt in locally |
| `APP_MEMORY_LIMIT` / `DB_MEMORY_LIMIT` | `768m` / `512m` | Container limits; the JVM heap is sized from the app's |
| `APP_SECURITY_USERS_0_USERNAME` … | – | Accounts, created on first start only |
| `APP_MEMORY_LIMIT` / `DB_MEMORY_LIMIT` | `768m` / `512m` | Container memory caps; the JVM heap is 65% of the app's |
| `APP_CPU_LIMIT` / `DB_CPU_LIMIT` | `1.5` / `1.0` | Container CPU caps, in cores |
| `TOMCAT_MAX_THREADS` | `50` | Concurrent requests served before queueing |
| `DB_POOL_SIZE` | `10` | Maximum open database connections |

### Safety guard

The app refuses to start against a non-embedded database while development
settings are active — `ddl-auto` set to `update`/`create`, or the H2 console
enabled. Those are corrected by the prod profile, but relying on the profile
alone fails open: run the jar without `SPRING_PROFILES_ACTIVE`, or lose the
variable on a hosting platform, and you would otherwise get Hibernate rewriting
the schema and an open SQL console. It also warns when the session cookie is not
`Secure` against a real database. An embedded H2 datasource is exempt, so local
development is unaffected.

### Schema

Local development lets Hibernate create the H2 schema (`ddl-auto=update`).
Production uses Flyway migrations in
`backend/src/main/resources/db/migration/postgresql` with `ddl-auto=validate`,
so the app refuses to start if the entities and the schema disagree rather than
silently altering production tables. Schema changes need a new `V2__*.sql`.

## Tests

```bash
cd backend  && ./mvnw test        # 28 tests
cd frontend && npx ng test --watch=false   # 54 tests
```

The backend suite runs against an in-memory database with its own fixture
accounts, so it needs no local configuration.

## Notes on security

- Passwords are **hashed** with BCrypt (salted, one-way), not encrypted
- All API endpoints require authentication except `/api/health` and login
- Session lives in an HttpOnly cookie; CSRF uses the double-submit cookie pattern
- Failed logins do not reveal whether a username exists

This is an internal tool intended to run on a local network. It has no HTTPS,
rate limiting, or account lockout — add those before exposing it to the internet.
