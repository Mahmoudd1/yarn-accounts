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

Serves `http://localhost:4200` and expects the backend on port 8080.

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
