# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Telechizapp — a self-hosted, server-rendered Express app for splitting trip expenses among friends. Google sign-in (open signup), SQLite storage, no frontend build step.

## Commands

```bash
npm run build   # tsc + copy src/views and public/ into dist/
npm start       # node dist/server.js  (requires prior build)
npm run dev     # ts-node + nodemon, watching ts/html/css under src/
```

There is no test suite, no linter, and no separate frontend bundler. The whole app is the Node process on `PORT` (default `8000`).

Deployment scripts (Ubuntu + Caddy + systemd):

```bash
sudo bash deploy.sh yourdomain.com   # one-time install
sudo bash update.sh                  # subsequent code pushes (run from synced copy)
```

## Architecture

Single Express process, server-rendered HTML, SQLite on disk. Request flow: `server.ts` → cookie-parser + language middleware → route handlers → `template.render(view, ctx)` → HTML.

### Things you must know before editing

**SQLite driver is `node:sqlite` (built-in), not `better-sqlite3`.** Reason: better-sqlite3 didn't compile on the dev machine (Node 25 arm64 darwin). API surface: `new DatabaseSync(path)`, `db.exec(sql)`, `db.prepare(sql).get/all/run(...)`. Schema is created idempotently in `initDb()` at boot — there are no migration files; alter the `CREATE TABLE IF NOT EXISTS` blocks in `src/db.ts` and existing DBs need manual `ALTER TABLE` (or wipe `data/expenses.db`).

**Custom template engine in `src/template.ts`** — not Pug/EJS/Handlebars. Supports only:
- `{{expr}}` (HTML-escaped) and `{{!expr}}` (raw)
- `{{if cond}}...{{else}}...{{/if}}` — comparisons `==`, `!=`, `>`, `<`, `>=`, `<=`, plus unary `!`. Both sides of a comparison can be paths, string/number/boolean/null literals, or quoted strings.
- `{{each arr as item}}...{{/each}}` — exposes `item`, `item_index`, `loop_index`. Nests correctly (balanced matching, not regex-lazy).

There is no general expression language. **Anything computed (CSS class names, derived booleans, counts, array-membership tests) must be pre-computed in the route and passed into the context.** Existing examples: `netClass` on balances, `canDelete`/`canEdit` on expenses, `isInSplit` per member, `matrixRows` for the accommodation form.

**Templates are read from disk at request time** (`fs.readFileSync` inside `render()`), from `dist/views/` in production. In dev (`npm run dev`) ts-node runs from `src/` so views resolve to `src/views/`. After `npm run build`, edits to `src/views/*.html` won't appear until the build is rerun — `npm run build` copies them into `dist/views`. The `dev` script watches `.html` too and restarts on changes.

**Sessions are an in-memory `Map`** (`src/auth.ts`) keyed by random UUID, 30-day TTL. They are lost on every restart — users get logged out on each deploy. There is no Redis or DB-backed session store. If you need persistence across restarts, that's an explicit feature change.

**Layout wrapping is implicit.** Every call to `render(viewName, ctx)` also reads `views/layout.html` and renders the view into the `{{!body}}` slot. Don't include `<html>` boilerplate inside individual views.

### Per-request locals

The language middleware in `server.ts` populates `res.locals` with:
- `lang` (`'en' | 'es'`)
- `t` — the translation object for that lang
- `langs`, `langNames` — for the language switcher
- `currentPath` — used by the switcher to round-trip back

Route handlers must spread `...res.locals` into the template context, otherwise translations and the language switcher break. Compare any existing route for the pattern.

### i18n

Strings live in `src/i18n.ts`. To add a string: add the key to the `Translations` interface, then add a value to **both** `en` and `es` (TypeScript will fail the build if you skip one). Supported langs are exactly `'en'` and `'es'` — the README's mention of French is aspirational; there's no `fr` table. Lang detection order: cookie `lang` → `Accept-Language` header → `'en'`. The switcher uses `GET /set-lang?lang=xx&back=/path`.

### Auth

`requireLogin` and `requireAdmin` middleware live in `src/auth.ts`. Sessions are unchanged (in-memory Map, 30-day TTL).

**Google sign-in is the primary login, and signup is open** — any Google account that completes the flow gets a user row created automatically with `is_admin = 0`. There is no allowlist. If you need to lock the app down, that's a feature change, not a config flag.

`src/services/google.ts` hand-rolls the OAuth 2.0 authorization-code flow against Google — no passport, no openid-client, no new npm deps (it uses global `fetch`). It reads `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `BASE_URL`; the redirect URI is always `${BASE_URL}/auth/google/callback` and must match the Authorized redirect URI registered in Google Cloud Console exactly. When the two credentials are absent, `isConfigured()` is false, the button is hidden and `/auth/google` bounces to `/login?error=disabled` — so local dev works with no Google setup at all.

CSRF is handled by a `oauth_state` cookie: `/auth/google` issues a random state into an httpOnly cookie and the callback refuses to proceed unless `?state` matches it. The `id_token` JWT signature is **not** verified — deliberately, because the token arrives over TLS from a direct server-to-server POST to Google's token endpoint. Don't reuse `decodeIdToken` on anything that came from a browser. Logins with `email_verified: false` are rejected.

`db.ts:upsertGoogleUser` resolves a profile to a row by **`google_sub` first, then `email`**, and only creates a new row if neither matches. The email fallback is what lets a pre-seeded row (notably the break-glass admin) keep its id and `is_admin` flag when its owner signs in with Google for the first time — the row's admin-set `name` wins over Google's. Because expenses, splits and trip memberships all reference `users.id`, that matching order is what preserves history; don't reorder it.

**Display names are the user's, not Google's.** `google.ts:firstName` takes the `given_name` claim, falling back to the first word of `name`, then the email local part — the app labels friends in lists, so it wants "Pedro", not a full legal name. Critically, `upsertGoogleUser` sets `name` **only when creating the row**: the `google_sub` branch refreshes `email` and `avatar_url` but deliberately leaves `name` alone, so a name the user chose in `/settings` isn't clobbered the next time they sign in. If you ever add a name refresh there, you silently undo every user's rename.

`/settings` has two independent forms: `POST /settings/name` (everyone) and `POST /settings/pin` (only rendered, and only accepted, when the account has a `pin_hash`). The navbar link is shown to all logged-in users.

**Break-glass PIN login is still there** (`POST /login`, bcryptjs, `hashPin`/`verifyPin`) but in production it is **admin-only** — a non-admin with a valid PIN is refused. In dev (`NODE_ENV !== 'production'`) any seeded fixture user may use it, which is how you log in locally without Google. `/settings` (PIN change) is gated on the user actually having a `pin_hash`, and the navbar link is hidden otherwise.

Admin seeding runs only in `NODE_ENV=production` from `ADMIN_PHONE`, `ADMIN_NAME`, `ADMIN_PIN` and `ADMIN_EMAIL`; otherwise a fixed dev fixture of 8 users (PIN `0000`) is seeded. Set `ADMIN_EMAIL` or your Google sign-in will create a second, ordinary account instead of linking to the admin row.

`access_log` is written on every login attempt (Google and PIN) and pruned to 2 days on each insert (`db.ts:logAccess`). Its first column is `identifier` — the email for Google logins, the phone for PIN logins. It was renamed from `phone`.

**Schema note:** `users.phone` and `users.pin_hash` are now nullable, and `google_sub`/`email`/`avatar_url` were added. SQLite cannot drop a `NOT NULL` constraint via `ALTER TABLE`, so a DB created before this change cannot accept Google signups; `initDb` detects that and throws at boot with the fix (delete `data/expenses.db*` and restart, losing all data). Uniqueness for `google_sub`, `email` and `phone` lives in `CREATE UNIQUE INDEX` statements rather than column definitions so fresh and migrated DBs take the same path — SQLite treats NULLs as distinct, so unlinked rows don't collide.

### Settlement algorithm

`src/services/settlements.ts`. `getBalances(tripId)` sums payments and split shares per member; `calculateSettlements(tripId)` does a greedy two-pointer pass over sorted creditors and debtors to produce the minimum-transfer plan. All money is rounded to cents; comparisons use a 1-cent tolerance (`0.01`) to ignore float dust. When splitting an expense across N people, the remainder cent is added onto the first split row (`expenses.ts` and the admin re-split path in `admin.ts`).

### Closing trips and confirming payments

`trips.is_active` controls whether new expenses may be added. Trip admins and global admins can toggle it through `POST /trip/:id/status`; both the add-expense page and its POST handler reject closed trips, so hiding the button is not the only enforcement. Reopening a trip deletes its settlement confirmations because new expenses can change every balance.

Payment acknowledgements are available only while a trip is closed. Each current calculated transfer is keyed in `settlement_confirmations` by trip, debtor, creditor, and integer amount in cents. The debtor can confirm “paid,” which leaves the transfer waiting for receipt. The creditor's “received” confirmation also fills the debtor timestamp because receipt necessarily proves the money was sent, immediately marking the transfer paid off. A trip admin who is neither party gets a separate confirmation action that likewise fills both timestamps on their behalf. `POST /trip/:id/settlement/:fromId/:toId/:amountCents/confirm` recalculates the settlement and requires an exact current match before accepting a party or trip-admin signal. SQLite triggers clear all acknowledgements for the trip whenever an expense is inserted, updated, or deleted, preventing stale confirmations after a ledger correction.

### Expense types

Two `expenses.type` values: `'standard'` and `'accommodation'`. Settlement math doesn't branch on type — both materialize their per-user totals into `expense_splits`, and `services/settlements.ts` reads only that table.

**Accommodation** has `from_date` and `to_date` (both NULL for standard). Range is **half-open** `[from, to)` — checkout night is not charged, matching hotel convention. Per-user-per-night assignments live in `expense_nights`. On insert/update, `services/accommodation.ts:computeNightShares` walks each night (cost = `amount / nights.length`), divides that night equally among its attendees, and writes the summed per-user totals into `expense_splits`. Cents-based math; remainder cents go to the first slot deterministically. Validation rejects ranges where any night has zero attendees.

Editing is via `GET/POST /expense/:id/edit`, gated by `expenses.ts:canModifyExpense` — works for both types, replacing splits (and nights, for accommodation) atomically. The accommodation form's night-by-member matrix is server-rendered when dates are known and re-built client-side via inline JS in `views/expense-form.html` when from/to change; checkbox state is preserved across rebuilds.

For sort stability, accommodation expenses set `expense_date = today` at creation and that value is preserved on edit. The trip view's `ORDER BY e.expense_date DESC, e.created_at DESC` therefore treats them like any other expense.

### Routes

Four routers all mounted at `/`:
- `routes/auth.ts` — `/login`, `/auth/google`, `/auth/google/callback`, `/logout`, `/settings`, `/settings/name`, `/settings/pin`
- `routes/trips.ts` — `/`, `/trip/new`, `/trip/:id`, `/trip/:id/status`, `/trip/:id/settlement/:fromId/:toId/:amountCents/confirm`, `/trip/:id/members/add`, `/trip/:id/members/:uid/admin`
- `routes/expenses.ts` — `/trip/:id/add`, `/expense/:id/delete`
- `routes/admin.ts` — `/admin` and `/admin/user/*`, `/admin/trip/*`, `/admin/expense/*`
- `routes/invites.ts` — `/invite/:token`, `/trip/:id/invite`, `/invite/:token/revoke`

Access control: trip membership is required to view a trip or add an expense unless the user is admin.

**Editing and deleting an expense both use the single predicate `expenses.ts:canModifyExpense`** — `paid_by === user.id || created_by === user.id || tripAdmin || is_admin`. The `tripAdmin` argument is passed in rather than looked up inside, so `trips.ts` can resolve it once per request instead of once per expense; it defaults to `false`, so forgetting it fails closed. `paid_by` is who *paid*; `created_by` is who *entered the row*, and they differ whenever you record an expense someone else paid for. Use the helper rather than open-coding the check: it is applied in four places (`GET`/`POST /expense/:id/edit`, `GET /expense/:id/delete`, and the `canEdit`/`canDelete` flags in `trips.ts`), and they must not drift apart. `created_by` is set on insert only and deliberately **not** reassigned when someone else edits the row. It is nullable for rows predating the column, which `initDb` backfills to `paid_by` (granting no new rights, since the payer could already edit).

### Two levels of admin

`users.is_admin` is **global** (the `/admin` panel, deleting trips, managing users). `trip_members.is_trip_admin` is **per trip** and unrelated. A trip admin may edit/delete any expense in that trip, add members, and create/revoke its invite links — nothing more. They cannot delete the trip, touch another trip, reach `/admin`, or **appoint other trip admins**: assignment (`POST /trip/:id/members/:uid/admin`) is `requireAdmin`, so the set of people with power over a trip can only be widened by a global admin. A trip may have any number of trip admins.

`auth.ts:isTripAdmin(userId, tripId)` and `auth.ts:canManageTrip(user, tripId)` are the two entry points — `canManageTrip` is global-admin-OR-trip-admin and gates member-add and both invite routes. Those three routes were previously `requireAdmin` and now use `requireLogin` plus an explicit `canManageTrip` check, which also changes their rejection from a `/login` redirect to a 403.

**The trip creator is auto-promoted** in `POST /trip/new`. The migration backfills `is_trip_admin = 1` for each trip's `created_by`, and runs **inside the `try` that adds the column**, so it happens exactly once — otherwise a global admin un-assigning a creator would be silently undone on the next restart.

**Adding members to an existing trip requires `canManageTrip`** (`POST /trip/:id/members/add`). `GET /trip/:id` precomputes `canManageMembers` and `nonMembers` (users not already on the trip) — the template can't compute either. The insert is `INSERT OR IGNORE ... SELECT ?, id FROM users WHERE id = ?`, so unknown user ids are dropped by the SELECT and existing members are absorbed by `OR IGNORE`, making double submits and hand-crafted ids harmless. Joining late doesn't disturb the money: `getBalances` derives its rows from `trip_members`, so a new member starts at 0/0/0 and only enters the settlement plan once they appear in an `expense_splits` row. There is deliberately no remove-member path — deleting a member who already has splits would silently unbalance the trip.

### Trip invite links

Admins create a shareable link from the trip page; anyone who opens it signs in with Google (creating an account if they don't have one) and is added to that trip. `services/invites.ts` owns the logic, `trip_invites` the storage. Tokens are 128-bit hex, multi-use, **expire after 7 days** (`INVITE_TTL_DAYS`) and are revocable; `getValidInvite` re-checks revoked/expired at redemption time, not just when the page loads, and rejects anything that isn't 32 hex chars before hitting the DB.

**`/invite/:token` is the only public page besides `/login`.** It resolves the session with `auth.ts:currentUser` (which doesn't redirect, unlike `requireLogin`): signed in → redeem and go to the trip; signed out → park the token in a cookie and offer Google.

The parking cookie is the crux. The invitee is logged out when they click, and `/auth/google/callback` has no other way to know which invite they came from — so `setPendingInvite` stores it in a short-lived `invite_token` cookie (same `SameSite=Lax` trick as `oauth_state`, and both cookies coexist through the round-trip). **Both** login paths — the Google callback and the break-glass PIN `POST /login` — end with `res.redirect(consumePendingInvite(...) ?? '/')`, so don't add a third login path without that call. If the cookie is lost the failure is benign: the user is simply logged in, and re-opening the link adds them immediately.

Redemption is idempotent — `INSERT OR IGNORE` into `trip_members` — and `uses` only increments when a row is actually inserted, so re-opening a link doesn't inflate the count. An invite revoked while someone is mid-sign-in leaves them logged in but not joined. Deleting a trip cascades its invites away.

## Conventions

- TypeScript strict mode; `commonjs` output. Imports use Node-style relative paths and the `node:` prefix for built-ins.
- No CSS framework — single hand-written `public/style.css`, dark theme, Outfit + JetBrains Mono from Google Fonts.
- Forms post `application/x-www-form-urlencoded`; checkbox arrays come back as either an array or a single value, hence the `Array.isArray(raw) ? ... : [raw]` pattern in `trips.ts`/`expenses.ts`. Keep that normalization.
- IPs in `access_log` are taken from `X-Forwarded-For` first (Caddy is the reverse proxy in prod), falling back to socket remote address.
