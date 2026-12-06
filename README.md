# TAKE_HOME

A focused full-stack service-usage dashboard take-home. The stack is Next.js App Router, TypeScript, Tailwind CSS, SQLite, and Prisma.

## Run locally

Requires Node.js 20.19 or newer and npm.

```sh
npm ci
npm run dev
```

`npm run dev` applies the checked-in database migration and seeds the data before starting Next.js. Open http://localhost:3000.

## Dashboard

The dashboard leads with services needing attention, request-weighted error rate, and the highest valid daily p95. A compact filter popover supports service, inclusive date range, and search by service or region. It pairs the issue explanation with a 14-day latency chart and a status-tinted table of all matching services. Service-level alert reasons are collapsed behind native, keyboard-accessible disclosures so the table stays easy to scan. Table copy stays dark on pale status fills for legibility.

Filter state resets on refresh. The sample is read-only and has no authentication; the API validates query inputs and returns generic errors for runtime failures.

## Database and data handling

The original assessment JSON is preserved unchanged at `data/service-usage.json`. Prisma stores usable daily metrics in SQLite and records import problems in `DataQualityIssue` with the original row JSON and a reason.

- Exact duplicates are skipped after keeping the first copy.
- Service names are lowercased only when the date/service key remains unambiguous.
- The conflicting `Payments-API` row on 2026-10-19 is kept as a flagged quality issue and excluded from usage metrics; its identity is not guessed.
- Missing p95 latency remains `null`.
- Negative cost is excluded from spend (`costCents: null`); the original value remains in the quality issue. A service total with any unknown or excluded source cost is labeled `partial`, rather than presented as complete.
- Spend is stored in integer cents to avoid floating-point totals.

The source contains 241 rows. The import stores 239 usage rows and five data-quality issues: one duplicate, one ambiguous service collision, two missing latency readings, and one negative cost.

To reapply the migration and repeat the import:

```sh
npm run db:setup
```

## Usage API

`GET /api/usage` returns available services, the selected date range, dashboard summaries, ranked service summaries with attention reasons and spend completeness, and matching daily records. Optional query parameters are `service`, inclusive `from` and `to` dates (`YYYY-MM-DD`), and case-insensitive `search` over service and region. Invalid dates, ranges, services, duplicate parameters, or unknown parameters return `400`; a valid filter with no matching rows returns an empty result.

The error rate is total errors divided by total requests. The p95 headline is the maximum valid **daily** p95 in the selected data, with its service and date; it is not a combined percentile. Missing p95 and cost remain unknown. Known spend is still returned when some costs are unknown, alongside a completeness flag; the UI labels that total `partial`. Attention flags use the documented shared thresholds and compare the latest seven available dates with the preceding seven when both windows exist.

## Checks

- `npm test` — initializes the sample database and runs import and database checks.
- `npm run lint` — runs ESLint.
- `npm run build` — creates a production build.

## Final UI and data notes

- Service rows keep their key metrics and status visible; a native disclosure expands the detailed error and trend signals only when requested.
- A spend total with an invalid or missing source cost is labeled `partial`. Known amounts stay visible, and the legend explains that invalid or missing costs are excluded.
- The review limits are shared demo thresholds, not service-specific production SLOs.

## One thing I would change

I would replace the shared alert limits with service-specific SLOs and add an explicit review path for unresolved source-data issues.

## Development notes

Codex helped inspect the supplied data, plan the phases, audit and refine the dashboard design, and implement the API, data handling, and frontend. The final implementation preserves the agreed design decisions, including dark table text on status-tinted rows, concise service rows with expandable signal details, and explicit labeling for incomplete spend.
