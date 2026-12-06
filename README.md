# Steady Operations

A full-stack take-home dashboard for a ten-minute morning review of service reliability, latency, and spend.

## What is included

- A Next.js and TypeScript dashboard with service, date-range, and search filters.
- A GET API backed by Prisma and SQLite.
- Import validation and data-quality tracking for the supplied JSON.
- Decision-focused summaries, trend signals, a latency chart, and a service table.

## Run locally

Requires Node.js 20.19 or newer and npm.

1. Install packages with **npm ci**.
2. Start the app with **npm run dev**.
3. Open http://localhost:3000.

Use **npm run dev -- --port 3001** if port 3000 is occupied.

## How the sample data loads

The source file is data/service-usage.json. Before development starts, npm runs the predev lifecycle script. It calls npm run db:setup, which applies the Prisma migration and runs prisma/seed.ts. The seed validates the JSON and writes usable metric rows and data-quality issues to SQLite before the server starts. No action in the dashboard is required.

npm start uses the same initialization through prestart. The seed replaces the sample rows every time the app starts; this is intentional for the read-only take-home fixture. Do not use this reset-on-start pattern for user-generated or production data.

To rerun the import manually, run **npm run db:setup** from the project root. The local database is ignored by Git.

## Data decisions

The source contains 241 rows. The import stores 239 metric rows and five data-quality issues:

- One repeated row is skipped after its first occurrence.
- One conflicting Payments-API spelling is excluded rather than guessed.
- Two missing p95 readings remain unknown.
- One negative cost is excluded from spend and remains in the raw issue record.

Costs are stored as integer cents. If any selected row has an unknown or excluded cost, the known subtotal is marked partial. Error rates are weighted by requests. The p95 headline is the maximum valid daily p95 in the selected range, not a percentile recalculated over the entire range.

## API

GET /api/usage supports service, inclusive from/to dates, and search across service and region. Invalid or repeated query parameters return HTTP 400. A valid filter with no matches returns an empty result. Runtime database errors are logged server-side and return a generic HTTP 500 response.

## Checks

- **npm test** runs the import, database, and dashboard-logic tests.
- **npm run lint** runs ESLint.
- **npm run build** creates the production build.

## Engineering notes

The technical architecture and data-handling decisions are documented in [docs/architecture.md](docs/architecture.md). The dashboard uses shared demo review thresholds; service-specific SLOs and an issue-review workflow would be the next improvements.

I set the product direction, stack, data-handling approach, and UI decisions. Codex helped implement and review the code as I guided the work phase by phase.

No live deployment is configured. The public repository is the submission artifact.
