# Yarn Accounts

A small bookkeeping app for a yarn/textile business: suppliers, yarn types,
purchases, payments and refunds, with a live per-supplier balance and account
history. Arabic and English UI with full right-to-left support.

- **Backend** — Spring Boot 4 (Java 25), Spring Data JPA, Spring Security, PostgreSQL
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

PostgreSQL is required — there is no embedded fallback, and the app refuses to
start without a database rather than quietly writing somewhere temporary.

```bash
brew services start postgresql@17          # macOS
createdb yarn

cd backend
cp application-local.properties.example application-local.properties
# set the datasource URL and your usernames/passwords in that file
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

### Railway

Railway builds the same `Dockerfile` and ignores `docker-compose.yml`, so the
Postgres service and the environment variables are wired up in the dashboard
instead. `railway.json` pins the builder, the health check and a single replica.

1. **Create the project.** Push this repo to GitHub, then *New Project → Deploy
   from GitHub repo*. Leave the root directory at `/` — the Dockerfile expects
   the repository root as its build context. (CLI equivalent: `npm i -g
   @railway/cli && railway login && railway init && railway up`.)
2. **Add the database.** *New → Database → Add PostgreSQL* in the same project.
3. **Wire the app to it.** Railway's Postgres exposes `DATABASE_URL` in
   `postgresql://…` form, which JDBC cannot parse, so build the JDBC URL from
   the individual variables rather than referencing `DATABASE_URL` directly. In
   the app service's *Variables*:

   ```
   DATABASE_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}
   DATABASE_USERNAME=${{Postgres.PGUSER}}
   DATABASE_PASSWORD=${{Postgres.PGPASSWORD}}
   SPRING_PROFILES_ACTIVE=prod
   COOKIE_SECURE=true
   APP_SECURITY_USERS_0_USERNAME=...
   APP_SECURITY_USERS_0_PASSWORD=...
   APP_SECURITY_USERS_0_DISPLAYNAME=...
   APP_SECURITY_USERS_1_USERNAME=...
   APP_SECURITY_USERS_1_PASSWORD=...
   APP_SECURITY_USERS_1_DISPLAYNAME=...
   APP_SECURITY_USERS_2_USERNAME=...
   APP_SECURITY_USERS_2_PASSWORD=...
   APP_SECURITY_USERS_2_DISPLAYNAME=...
   ```

   `${{Postgres.*}}` resolves over Railway's private network, so the database is
   never exposed publicly. Rename the reference if the service is not called
   `Postgres`.
4. **Generate a domain.** *Settings → Networking → Generate Domain*. Do not set
   `PORT`: Railway injects it and the app binds whatever it is given.
5. **Deploy.** Flyway creates the schema on first boot and the three accounts are
   seeded once. Watch the deploy log for `Created login '…'`.

Notes specific to Railway:

- **TLS is handled at the edge**, so `COOKIE_SECURE=true` is correct here. The
  prod profile already trusts `X-Forwarded-Proto`, so the app sees the original
  `https://` request.
- **Resource limits come from the plan**, not from `docker-compose.yml`. The JVM
  reads whatever cgroup limit Railway applies, so `MaxRAMPercentage=65` sizes the
  heap correctly without further configuration.
- **Keep `numReplicas` at 1.** Sessions live in the app's memory, so a second
  replica would sign users out whenever a request landed on the other instance.
- **`SPRING_PROFILES_ACTIVE=prod` is not optional here.** The Dockerfile sets it,
  but if it is ever overridden the safety guard aborts the deploy with *Refusing
  to start against a non-embedded database* rather than letting Hibernate touch
  the Railway database.
- **Back up the database** — Railway's own backups are a paid feature; otherwise
  `railway connect Postgres` and `pg_dump` on a schedule.

### Deploying to a platform (Railway, Render, Fly, ...)

`docker-compose.yml` is **not** used by these platforms — they build the
`Dockerfile` and take configuration from their own environment-variable
settings, so everything the compose file declares (accounts, database wiring,
memory limits) must be set there instead:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | A **JDBC** URL: `jdbc:postgresql://HOST:PORT/DATABASE`. Managed databases usually publish `postgresql://user:pass@host/db`, which Spring cannot use as-is. |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` | From the managed database |
| `APP_SECURITY_USERS_0_USERNAME` / `APP_SECURITY_USERS_0_PASSWORD` | First login; repeat with `_1_` and `_2_` for the others |
| `SPRING_PROFILES_ACTIVE` | `prod` (already set in the Dockerfile) |

On Railway, reference the database service rather than pasting values:

```
DATABASE_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}
DATABASE_USERNAME=${{Postgres.PGUSER}}
DATABASE_PASSWORD=${{Postgres.PGPASSWORD}}
```

Two things to check in the startup log, which reports both explicitly:

- **No accounts.** With no `APP_SECURITY_USERS_*` variables the seeder creates
  nothing and every login is rejected — indistinguishable from a wrong password
  in the browser.
- **No `DATABASE_URL`.** The app falls back to a local H2 file *inside the
  container*, which is wiped on every redeploy, taking your data with it.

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
- **Back up the database.** See below — and test a restore before you need one.

### Backups

Requires the Postgres client tools (`brew install libpq` on macOS — the scripts
find it even though Homebrew keeps it off the PATH).

```bash
DATABASE_PUBLIC_URL='postgresql://...' ./scripts/backup-db.sh [output-dir]
```

Writes a compressed, timestamped dump (default `./backups/`, gitignored) and
keeps the most recent `KEEP` files, 12 by default. The URL comes from the
environment so it stays out of shell history. On Railway use
`DATABASE_PUBLIC_URL` from the Postgres service's Variables tab; the internal
`*.railway.internal` host resolves only inside Railway's network and the script
rejects it with a reminder.

Restoring is destructive and asks for confirmation:

```bash
CONFIRM=yes DATABASE_PUBLIC_URL='postgresql://...' ./scripts/restore-db.sh backups/FILE.dump
```

A backup nobody has restored is a guess. Restore one into a scratch database
occasionally and compare row counts against the source.

### Workflow: seed locally, deploy, then back up monthly

1. **Enter the starting data locally** through the UI at `http://localhost:4200`.
2. **Export and load it** into the deployed database, once the server is up and
   Flyway has created the schema — see below.
3. **Back up monthly** from the server with `scripts/backup-db.sh`.

After step 2 the server is the source of truth. Continuing to enter data locally
and re-exporting risks colliding ids, because both databases would be assigning
them independently. If you do need to re-run the export later it is safe — every
statement is `ON CONFLICT (id) DO NOTHING` — but only rows created locally
before the ids diverged will still line up.

### Moving local data to a deployed database

Data entered against the local H2 database can be copied into the deployed
Postgres one. The schema must already exist there (Flyway applies it on first
start).

```bash
# 1. Stop the local app -- H2 allows only one connection to the file.
# 2. Export (H2_JAR is in ~/.m2, e.g. .../com/h2database/h2/2.4.240/h2-2.4.240.jar)
java -cp "$H2_JAR" scripts/ExportH2Data.java \
     "jdbc:h2:file:$PWD/backend/data/backenddb" data-export.sql

# 3. Load it
psql "$DATABASE_PUBLIC_URL" -f data-export.sql
```

The export preserves primary keys, because purchases, payments and refunds
reference them; every statement is `ON CONFLICT (id) DO NOTHING`, so re-running
the load cannot duplicate rows; and it advances each identity sequence past the
copied ids, without which the app's next insert would reuse id 1 and fail.

`app_user` is not exported — logins belong to their environment and come from
configuration there.

The exporter lists the columns each table should have rather than reading them
from H2. A long-lived local database run with `ddl-auto=update` accumulates
columns that were dropped from the entities (H2 never removes them), and
selecting those would fail the load. Any it finds are reported and skipped.

### Configuration

Every value below is an environment variable; defaults suit local development.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | – | Set to `prod` for Postgres + Flyway + secure cookies |
| `DATABASE_URL` | **required** | PostgreSQL JDBC URL; the app will not start without it |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` | empty | Database credentials |
| `PORT` | `8080` | HTTP port |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200` | Comma-separated; empty in prod (same-origin) |
| `COOKIE_SECURE` | `false` (`true` in prod) | Require HTTPS for the session cookie |
| `APP_MEMORY_LIMIT` / `DB_MEMORY_LIMIT` | `768m` / `512m` | Container limits; the JVM heap is sized from the app's |
| `APP_SECURITY_USERS_0_USERNAME` … | – | Accounts, created on first start only |
| `APP_CPU_LIMIT` / `DB_CPU_LIMIT` | `1.5` / `1.0` | Container CPU caps, in cores |
| `TOMCAT_MAX_THREADS` | `50` | Concurrent requests served before queueing |
| `DB_POOL_SIZE` | `10` | Maximum open database connections |

### Safety guard

The app refuses to start unless `DATABASE_URL` is a PostgreSQL JDBC URL, and
explains what to set when it is missing or in the `postgresql://` form that
managed providers publish. It also warns when the session cookie is not `Secure`.

This exists because an earlier version fell back to a local file database when
`DATABASE_URL` was absent: a deployment missing that variable started up looking
healthy while writing to container storage that is destroyed on every redeploy.
H2 is now a test-only dependency and is not on the runtime classpath at all, so
that fallback is impossible rather than merely discouraged.

### Schema

Flyway owns the schema in **every** environment, from
`backend/src/main/resources/db/migration/postgresql`, and Hibernate runs with
`ddl-auto=validate` so it never alters a table — the app refuses to start if the
entities and the schema disagree. Schema changes need a new `V2__*.sql`.

Tests run against in-memory H2 in PostgreSQL compatibility mode applying those
same migrations, so a fresh clone can run the suite with nothing installed while
still exercising the real schema.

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
