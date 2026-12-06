# Architecture and data flow

## Purpose

This is a read-only operations dashboard for a fixed, 30-day sample of service-usage data. An operations lead should be able to spot reliability and latency issues quickly, then inspect the supporting service metrics.

The implementation is intentionally small: one Next.js page, one read-only API route, a SQLite database, and a data importer. It does not include accounts, writes from the UI, background workers, caching, or a cloud deployment.

## Stack

- Next.js App Router and React, with TypeScript.
- Route handler at app/api/usage/route.ts.
- Prisma ORM with SQLite for local persistence.
- Tailwind CSS is installed; the page styling is primarily in app/globals.css.
- Inline SVG for the latency chart. No chart or state-management package is used.

## Key technical choices

- Keep the API in a Next.js route handler instead of running a separate Express or Nest service. This keeps the page and API in one deployable application.
- Use SQLite and Prisma because the sample is small, relational, and local-first. No separate database service is needed to run the take-home.
- Aggregate the 239 accepted records in application code. This keeps the calculations easy to review; move filtering and aggregation into SQL only if the dataset grows.
- Keep interactive state in the dashboard page. One route does not need Redux or Zustand.
- Use the startup seed for this read-only fixture so a local start is reproducible. The same pattern must not be used for persistent user data because it replaces rows.
- Skip authentication, caching, rate limiting, and a public deployment for this fixed sample submission. They would add infrastructure without changing the requested dashboard behavior.

## Request and data flow

1. data/service-usage.json is the checked-in source.
2. prisma/seed.ts reads and validates the source using lib/usage-import.ts.
3. The seed replaces UsageRecord and DataQualityIssue rows in one database transaction.
4. app/api/usage/route.ts reads the metric rows and calls lib/usage-dashboard.ts.
5. The dashboard logic validates filters, selects matching rows, and computes summaries and attention signals.
6. app/page.tsx fetches the API response and renders the dashboard.

## Database lifecycle

The database file defaults to prisma/usage-dashboard.db and is ignored by Git.

- npm run dev invokes predev, which runs npm run db:setup before Next.js starts.
- npm start invokes prestart, which runs the same setup before the production server starts.
- npm run db:setup applies Prisma migrations and then runs the seed.
- The seed reads the JSON from the repository's data directory. Run these commands from the project root.

Seeding deletes and recreates the sample usage and issue rows. This is deliberate for a read-only take-home dataset: a fresh start always has the checked-in sample data. It would not be safe for user-generated or production records.

No live URL is configured. The app is delivered through its public Git repository and can be run locally.

## Schema and data integrity

UsageRecord stores one accepted service/day measurement:

- sourceRow preserves the input row number and is unique.
- date is an ISO YYYY-MM-DD string.
- service is the normalized lowercase service key; sourceService preserves the source spelling.
- requests, errors, and p95Ms represent request counts, error counts, and daily p95 latency in milliseconds.
- costCents stores valid spend as integer cents. Null means unknown or excluded, not zero.
- A unique date/service constraint prevents multiple accepted rows for the same service/day.
- Indexes support service/date access.

DataQualityIssue records the source row, date, service spelling, issue code, message, and original row JSON. It is kept separate from usable metric rows so the dashboard does not calculate with ambiguous or invalid data.

## Import rules

lib/usage-import.ts checks the input shape and each row's fields. Invalid dates, empty service/region, non-integer or negative counts, errors greater than requests, invalid p95 values, non-finite costs, and costs with more than two decimal places fail the import.

For the supplied dataset:

- Repeated rows with the same import fingerprint keep the first copy; later copies are recorded as duplicates.
- Service names are normalized to lowercase. When different source spellings collide on a date and service, a single uniquely canonical lowercase row wins. Otherwise the conflicting rows are excluded and recorded for review.
- Missing p95 stays null and is recorded as a quality issue.
- Negative cost stays in the raw issue record but becomes null in metrics. It is excluded from spend.
- The file has 241 source rows; the seed stores 239 metric rows and five quality issues.

## API contract

GET /api/usage returns matching daily records, available service names, the effective date range, dashboard summary, and ranked service summaries.

Supported query parameters:

- service: exact known service name.
- from and to: inclusive ISO dates.
- search: case-insensitive match against service name or region.

Unknown parameters, duplicate parameters, malformed dates, reversed ranges, unknown service names, and search strings longer than 100 characters return HTTP 400. A valid filter with no matches returns an empty result. Database failures are logged on the server and return a generic HTTP 500 response.

The route reads the 239-row dataset and filters/aggregates in application code. This is simple and appropriate for this fixed sample. For a substantially larger dataset, push filtering and aggregation into SQL.

## Dashboard calculations

- Error rate is total errors divided by total requests, so high-traffic services contribute proportionally to the overall rate.
- The p95 headline is the maximum reported daily p95 in the selected rows. It is not a percentile calculated over the full date range.
- Spend is the sum of known costs. The API returns cost completeness separately; the UI labels a total partial when any selected row has unknown or excluded cost.
- Attention thresholds are strict: error rate greater than 1.00% or daily p95 greater than 500 ms.
- Trend checks compare the latest seven available data dates with the preceding seven. They require each service to have a row on each date. Error rate is flagged when it rises by at least 25% and by at least 0.25 percentage points; average available daily p95 is flagged when it rises by at least 25%.
- Services are ordered by number of attention signals, then by error rate.

These limits are demo review thresholds, not service-specific production SLOs.

## Frontend behavior

The page keeps filter state locally and requests new API results when filters change. Search is debounced by 250 ms; an in-flight request is aborted when replaced. Service/date changes apply immediately when the range is valid. A reversed range is reported locally.

Detailed per-service signal explanations are collapsed in native disclosure controls. Status, error rate, latency, requests, spend, and service identity stay visible in the table. Filter state resets on refresh.

## Security and operational scope

The API is read-only and the dataset is public sample data, so authentication and authorization are intentionally omitted. Query values are allow-listed and validated. Prisma is used for database access; request input is not interpolated into SQL.

The SQLite database file and environment files are ignored. Do not commit local database files or secrets.
