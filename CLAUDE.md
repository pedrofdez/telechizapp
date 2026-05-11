# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Telechizapp — a self-hosted, server-rendered Express app for splitting trip expenses among friends. Phone + PIN login (no email/OAuth), SQLite storage, no frontend build step.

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

`requireLogin` and `requireAdmin` middleware live in `src/auth.ts`. PINs are hashed with bcryptjs. The login route writes to `access_log`, which is pruned to 2 days on each insert (`db.ts:logAccess`). Admin seeding runs only in `NODE_ENV=production` from env vars (`ADMIN_PHONE`, `ADMIN_NAME`, `ADMIN_PIN`); otherwise a fixed dev fixture of 6 users (PIN `0000`) is seeded.

### Settlement algorithm

`src/services/settlements.ts`. `getBalances(tripId)` sums payments and split shares per member; `calculateSettlements(tripId)` does a greedy two-pointer pass over sorted creditors and debtors to produce the minimum-transfer plan. All money is rounded to cents; comparisons use a 1-cent tolerance (`0.01`) to ignore float dust. When splitting an expense across N people, the remainder cent is added onto the first split row (`expenses.ts` and the admin re-split path in `admin.ts`).

### Expense types

Two `expenses.type` values: `'standard'` and `'accommodation'`. Settlement math doesn't branch on type — both materialize their per-user totals into `expense_splits`, and `services/settlements.ts` reads only that table.

**Accommodation** has `from_date` and `to_date` (both NULL for standard). Range is **half-open** `[from, to)` — checkout night is not charged, matching hotel convention. Per-user-per-night assignments live in `expense_nights`. On insert/update, `services/accommodation.ts:computeNightShares` walks each night (cost = `amount / nights.length`), divides that night equally among its attendees, and writes the summed per-user totals into `expense_splits`. Cents-based math; remainder cents go to the first slot deterministically. Validation rejects ranges where any night has zero attendees.

Editing is via `GET/POST /expense/:id/edit`, gated to creator (`paid_by === user.id`) or admin — works for both types, replacing splits (and nights, for accommodation) atomically. The accommodation form's night-by-member matrix is server-rendered when dates are known and re-built client-side via inline JS in `views/expense-form.html` when from/to change; checkbox state is preserved across rebuilds.

For sort stability, accommodation expenses set `expense_date = today` at creation and that value is preserved on edit. The trip view's `ORDER BY e.expense_date DESC, e.created_at DESC` therefore treats them like any other expense.

### Routes

Four routers all mounted at `/`:
- `routes/auth.ts` — `/login`, `/logout`, `/settings` (change PIN)
- `routes/trips.ts` — `/`, `/trip/new`, `/trip/:id`
- `routes/expenses.ts` — `/trip/:id/add`, `/expense/:id/delete`
- `routes/admin.ts` — `/admin` and `/admin/user/*`, `/admin/trip/*`, `/admin/expense/*`

Access control: trip membership is required to view a trip or add an expense unless the user is admin. Expense deletion requires `paid_by === user.id` or admin.

## Conventions

- TypeScript strict mode; `commonjs` output. Imports use Node-style relative paths and the `node:` prefix for built-ins.
- No CSS framework — single hand-written `public/style.css`, dark theme, Outfit + JetBrains Mono from Google Fonts.
- Forms post `application/x-www-form-urlencoded`; checkbox arrays come back as either an array or a single value, hence the `Array.isArray(raw) ? ... : [raw]` pattern in `trips.ts`/`expenses.ts`. Keep that normalization.
- IPs in `access_log` are taken from `X-Forwarded-For` first (Caddy is the reverse proxy in prod), falling back to socket remote address.
