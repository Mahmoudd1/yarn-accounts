# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Bookkeeping for a yarn/textile business: suppliers, yarn types, purchases, payments and refunds,
with live per-supplier balances and a combined account history. Spring Boot 4 (Java 25) API plus an
Angular 22 frontend, bilingual Arabic/English with RTL. Used by three people on a small deployment.

## Commands

`java` is not on the PATH on this machine. Every Maven command needs:

```bash
export JAVA_HOME=/opt/homebrew/Cellar/openjdk@25/25.0.4.1/libexec/openjdk.jdk/Contents/Home
export PATH=$JAVA_HOME/bin:$PATH
```

Node is at `/opt/homebrew/bin` and may also need adding to the PATH.

```bash
# Backend (from backend/)
./mvnw spring-boot:run                              # http://localhost:8080
./mvnw test                                         # all tests
./mvnw test -Dtest=AuthenticationTests              # one class
./mvnw test -Dtest='QuickPurchaseTests#rollsBackTheSupplierAndYarnTypeWhenAlaterStepFails'
./mvnw clean package -DskipTests                    # jar

# Frontend (from frontend/)
npm start                                           # http://localhost:4200
npx ng test --watch=false                           # all tests
npx ng test --watch=false --include=src/app/language.spec.ts   # one file
npx ng test --watch=false --filter='^UI language'   # by suite/test name
npx ng build --configuration production
```

Local development needs PostgreSQL running (`brew services start postgresql@17`). Tests use
in-memory H2 in PostgreSQL compatibility mode with the same Flyway migrations, so they need nothing
installed and can run while the app is up.

## Architecture

### Derived values are never stored

Purchase `totalCost`, supplier balance, running balance and per-yarn-type totals are all computed per
request. There is no balance column anywhere, and adding one would be a regression.

- `YarnPurchase.getTotalCost()` is `@Transient`: `(quantity × unitPrice) + transportFee`
- `SupplierService.balance()` = `totalPurchases − totalPaid − totalRefunded`
- `SupplierService.history()` merges purchases, payments and refunds into one ledger sorted by date,
  then type, then id — the tiebreaker matters, otherwise the running balance shuffles between calls
  on any day with multiple entries
- Purchase totals are summed from each row's rounded `getTotalCost()` so the balance always agrees
  with the per-row figures shown in the UI

The frontend does not recompute the running balance when filtering the history table; filtered rows
keep the server's value, so a filtered view still shows each row's true account position.

### Deletion is guarded, not cascaded

`SupplierService.delete` and `YarnTypeService.delete` check for related rows and throw
`ResponseStatusException(CONFLICT)` with a specific message ("Cannot delete supplier with existing
purchases/payments/refunds"). `GlobalExceptionHandler` maps `DataIntegrityViolationException` to a
generic 409 as a backstop only.

### Transactions

`QuickPurchaseService.quickAdd` is the one multi-step write: it matches or creates a supplier and a
yarn type by name (case-insensitive, trimmed), saves the purchase, and saves a payment when
`amountPaid > 0` — all under `@Transactional`. Removing that annotation leaves orphaned rows on
failure; there is a test that fails if it goes missing.

### Security

Session-based, not JWT. Passwords are BCrypt-hashed by `UserSeeder` from `app.security.users[*]`
config; seeding **never overwrites an existing account**, so changing a password in configuration
after first run has no effect (delete the `APP_USER` row and restart). Accounts for local
development live in `backend/application-local.properties`, which is gitignored and imported via
`spring.config.import=optional:file:./application-local.properties`.

`/api/health`, `/api/auth/login` and `/api/auth/me` are open; all other `/api/**` requires a session.
**Everything that is not `/api` is public** — that is the packaged frontend, and the login page is
part of it, so locking it down makes the app unusable.

CSRF is enabled with the double-submit cookie pattern. `auth.interceptor.ts` reads the `XSRF-TOKEN`
cookie and sets `X-XSRF-TOKEN` by hand, because Angular's built-in XSRF support only covers relative
URLs and development calls an absolute origin. Tests that call the API must sign in — extend
`AuthenticatedApiTest`, which handles the session and CSRF token.

### Internationalisation

Every user-facing string is a key in `frontend/public/assets/i18n/{en,ar}.json` (~216 keys, both
files must stay in sync). Two independent direction mechanisms:

- **Document direction**: `LanguageService` sets `dir="rtl"`/`ltr` on `<html>` for the UI language
- **Per-field direction**: `dir="auto"` on text inputs, textareas and data table cells, so an Arabic
  supplier name reads correctly while the UI is in English and vice versa

Never remove `dir="auto"` when adding a field that holds user data. CSS must use logical properties
(`margin-inline-start`, `text-align: start`) so layout mirrors; physical `left`/`right` will not.

Components store a translation **key** in error signals and render `{{ errorMessage() | translate }}`.
Server-supplied messages pass through unchanged, since ngx-translate returns unknown keys verbatim.
List headings expose `headingKey()` + `headingParams()` rather than a built string, so they
retranslate on a language switch without a reload.

### Frontend conventions

Standalone components with signals throughout; no NgModules. Lists that serve both an unfiltered and
a per-supplier view switch on `route.data.scope` (`'all'` vs `'supplier'`) — see
`purchase-list`, `payment-list`, `refund-list`. The API base URL comes from
`src/environments/environment.ts`; the production build swaps in `environment.prod.ts`, which uses
relative URLs.

## Deployment

Single-origin: the Angular build is packaged into the Spring Boot jar and served by it
(`SpaResourceConfig` falls back to `index.html` for browser routes, excluding `/api`). That removes
CORS and cross-site cookie problems from the deployed setup.

- **PostgreSQL everywhere.** Flyway owns the schema in every environment and `ddl-auto=validate`
  means Hibernate never alters a table. Schema changes need a new `V2__*.sql` in
  `db/migration/postgresql`.
- There is **no embedded fallback**. `DATABASE_URL` is required with no default, H2 is a test-only
  dependency, and `DeploymentSafetyCheck` refuses to start without a `jdbc:postgresql:` URL. An
  earlier version fell back to an H2 file, and a deployment missing `DATABASE_URL` silently wrote to
  container storage that was wiped on every redeploy — that cost real data. Do not reintroduce a
  default here.
- Production (`SPRING_PROFILES_ACTIVE=prod`) adds only what differs behind a proxy: `Secure` cookie,
  forwarded headers, graceful shutdown.
- Platform deploys (Railway etc.) build the `Dockerfile` and **ignore `docker-compose.yml`**;
  configuration comes from the platform's own variables, and `DATABASE_URL` must be a `jdbc:` URL.

Docker is not installed on this machine, so the image build and compose file are unverified. The jar
path has been exercised by hand.

## Testing notes

Backend tests use in-memory H2 in PostgreSQL mode via `@TestPropertySource`, applying the real
Flyway migrations, plus a shared `src/test/resources/application-test.properties` holding fixture
accounts (`alpha`/`bravo`/`charlie`). A fresh clone can run the suite with nothing installed. Frontend specs load
the real `en.json`/`ar.json` through `testing/translate-testing.ts`, so a missing or wrong
translation key fails the suite.
