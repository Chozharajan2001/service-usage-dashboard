# TAKE_HOME

A focused full-stack service-usage dashboard take-home. The stack is Next.js App Router, TypeScript, Tailwind CSS, SQLite, and Prisma.

## Run locally

Requires Node.js 20.19 or newer and npm.

```sh
npm ci
npm run dev
```

`npm run dev` applies the checked-in database migration and seeds the data before starting Next.js. Open http://localhost:3000.

## Database and data handling

The original assessment JSON is preserved unchanged at `data/service-usage.json`. Prisma stores usable daily metrics in SQLite and records import problems in `DataQualityIssue` with the original row JSON and a reason.

- Exact duplicates are skipped after keeping the first copy.
- Service names are lowercased only when the date/service key remains unambiguous.
- The conflicting `Payments-API` row on 2026-10-19 is kept as a flagged quality issue and excluded from usage metrics; its identity is not guessed.
- Missing p95 latency remains `null`.
- Negative cost is excluded from spend (`costCents: null`); the original value remains in the quality issue.
- Spend is stored in integer cents to avoid floating-point totals.

The source contains 241 rows. The import stores 239 usage rows and five data-quality issues: one duplicate, one ambiguous service collision, two missing latency readings, and one negative cost.

To reapply the migration and repeat the import:

```sh
npm run db:setup
```

## Checks

- `npm test` — initializes the sample database and runs import and database checks.
- `npm run lint` — runs ESLint.
- `npm run build` — creates a production build.

## One thing I would change

I would replace the shared alert limits with service-specific SLOs and add an explicit review path for unresolved source-data issues.
