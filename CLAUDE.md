# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

SmartSpend AI: a personal finance / budget planner. Two independent npm projects, `server/` (Express + Prisma + MySQL, ESM JavaScript) and `client/` (React 19 + Vite + Tailwind 4). No TypeScript, no linter configured, no monorepo tooling — run commands inside each folder.

## Commands

```bash
docker compose up -d              # local MySQL 8.4 on 127.0.0.1:3306 (also creates smartspend_shadow)

# server/  (copy .env.example to .env first; JWT_SECRET is required even for tests of modules that import config)
npm run dev                       # node --watch, http://localhost:4000
npm test                          # node:test, runs test/*.test.js (pure logic, no DB needed)
node --test test/planner.test.js  # one test file
node --test --test-name-pattern="daily limit" "test/*.test.js"   # tests by name
npm run db:deploy                 # apply migrations (safe; never resets)
npm run db:migrate -- --name x    # schema.prisma edit -> new migration (dev only, needs SHADOW_DATABASE_URL)
npm run db:status
npm run db:seed                   # demo user demo@smartspend.app / demo12345

# client/
npm run dev                       # http://localhost:5173, proxies /api -> :4000
npm run build
```

Never use `prisma db push` or `prisma migrate reset` on a database worth keeping. Every schema change is a committed SQL migration in `server/prisma/migrations`.

Tests set `process.env.JWT_SECRET`/`DATABASE_URL` before dynamically importing modules, because `src/config.js` throws at import time when `JWT_SECRET` is missing. Follow that pattern in new tests.

## Server architecture

- `src/app.js` wires everything: helmet, CORS (`CLIENT_ORIGIN`, comma-separated), rate limits on login/register, then `requireAuth` on all of `/api` except `/api/auth`. Routes in `src/routes/` are thin; logic lives in `src/services/`.
- Route conventions: wrap async handlers in `handler()` from `lib/http.js`; throw `HttpError` / `badRequest()` / `notFound()` (rendered by `middleware/error.js` as `{ error, details }`); validate with `validate({ body, query, params })` using Zod schemas from `lib/schemas.js` (`money`, `isoDate`, `month`, `id`). Validated query lands on `req.validQuery`, body/params replace `req.body`/`req.params`.
- **Ownership**: every Prisma query is scoped by `userId: req.user.id`. Any referenced `accountId`/`categoryId`/`goalId` from input must go through `assertOwned()` (`lib/ownership.js`).
- **Money**: all arithmetic in integer cents via `lib/money.js` (`toCents`, `fromCents`, `centsToDecimal` for DB writes, `allocate` for exact splits). DB columns are `DECIMAL(12,2)`; the API exposes plain numbers. Never do float math on amounts.
- **Dates**: a date is the user's local calendar day as `"YYYY-MM-DD"`. `DATE` columns are UTC-midnight `Date` objects; convert with `toDate`/`toIso` from `lib/dates.js`. "Today" is always `todayIn(user.timezone)`, never the server clock. Recurring schedules use `nextOccurrence(iso, frequency, anchorDay)` with `anchorDayOf(recurring)` so month-end bills (31st) don't drift.
- Transaction `type` is `income`, `expense` or `savings` (money moved into a goal).
- `services/finance.js` (totals, budget status, balances), `planner.js` (`computeDailyPlan` is pure and unit-tested; `dailyPlan` loads data), `analytics.js`, `alerts.js` (budget threshold alerts from real DB totals; `createOnce` dedupes notifications).
- **Maintenance** (`services/maintenance.js`): posts due recurring transactions, bill reminders, unusual-spending detection, weekly report. Runs hourly for all users from `index.js`, and lazily per user from the notifications/reports/recurring routes (throttled to once per 10 min unless `force`). Recurring posting uses an optimistic guard on `nextDueDate` to be race-safe.
- Voice input: the browser's Web Speech API turns speech into text (`client/src/lib/speech.js`); `POST /api/transactions/parse` turns the text into a form draft with the rule-based parser in `services/voice.js` (VI/EN amounts like "1 triệu 2", "50k", "$12.50"; topic keywords → the user's categories). Deliberately no AI: add cases to `test/voice.test.js` when extending it.
- Write endpoints that can cross a budget threshold return `alerts`, which the client shows as toasts (`useAlertToasts`).

### AI (Gemini)

Gemini never does accounting. `services/ai.js` builds a de-identified snapshot (`buildSnapshot`) from cents-computed figures, sends it to Gemini with a JSON response schema (`services/gemini.js` → `generateJson`), then validates with Zod and sanitises the answer (e.g. Auto Budget amounts re-split with `allocate` so they sum to income). Keep it that way: no names/emails to the AI, no AI-derived numbers in alerts.

- AI is enabled only when both `GEMINI_API_KEY` and `GEMINI_MODEL` are set; the code intentionally has no default model name.
- Without AI (or after a `quota_daily` error, tracked in memory until midnight Pacific), insight and Auto Budget fall back to `ruleBasedInsight` / rule-based splits; chat is disabled. Failed calls are never retried automatically.
- `AI_DAILY_MESSAGE_LIMIT` caps chat per user per local day (0 = unlimited, default 20); only answered messages count.

## Client architecture

- `lib/api.js`: `fetch` wrapper; base is `VITE_API_URL` or `/api`; JWT in `localStorage` (`smartspend.token`); a 401 triggers logout via `setUnauthorizedHandler`.
- `lib/auth.jsx`: `AuthProvider` restores the session from `/auth/me`; only a 401 clears the token (network errors keep it and show a retry screen). Register sends the browser timezone.
- `lib/hooks.jsx`: `useApi(path, query)` → `{ data, error, loading, reload }` (ignores stale responses), toast provider.
- `App.jsx` routes; pages in `src/pages/`, shared UI kit in `components/ui.jsx` (`Card`, `Button`, `Field`, `MoneyInput`, `Modal`, `PageHeader`, `MonthPicker`, `Segmented`, …) — reuse it rather than writing raw controls.
- `lib/format.js` holds currency formatting; `setCurrency` is called from auth with the user's currency.

### Styling

Design system is "soft playful neo-brutalism": cream background, thick ink borders, zero-blur hard shadows, flat candy colors. Tokens are CSS variables in `client/src/index.css` (`:root` and `:root[data-theme="dark"]`), plus Tailwind `@theme` aliases (`canvas`, `ink`, `ink-2`, `ink-3`, `line`, `brand-*`). Theme is toggled via `lib/theme.jsx` setting `data-theme` on `<html>`. Candy fills (`--neo-*`, `.neo-fill-*`) are the same in both themes, so text on them must stay dark ink (`#14102B`) rather than following `--ink`, which turns light in dark mode — check both themes when touching colors.
