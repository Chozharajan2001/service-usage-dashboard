# Implementation record

## Code map

- app/page.tsx owns the dashboard page, filter state, API fetch lifecycle, and current page rendering.
- app/api/usage/route.ts exposes GET /api/usage.
- lib/usage-import.ts validates and normalizes the source JSON.
- lib/usage-dashboard.ts validates query parameters, filters rows, and computes summaries/signals.
- lib/prisma.ts creates the SQLite Prisma client.
- prisma/schema.prisma defines usage and data-quality tables.
- prisma/seed.ts imports the checked-in dataset.
- tests/ covers import normalization, SQLite persistence, and dashboard calculations.

The page is a client component because filters, popover dismissal, keyboard handling, and API refreshes are interactive. React state is sufficient for one dashboard route; no global store or query library is needed.

## Data lifecycle

The sample JSON is the source of truth. Both development and production npm start lifecycle hooks run db:setup before starting Next.js. That command applies migrations and seeds the local SQLite database. The seed replaces the fixture rows, which is appropriate only while this app remains a read-only sample dashboard.

The API response includes cost completeness. A service with a negative or otherwise unavailable cost still shows its known spend, labeled partial in the table. This avoids treating an excluded cost as zero or presenting a partial sum as complete.

## UI implementation

The toolbar combines the compact filter popover, removable criteria chips, and a result count. A request updates the dashboard when filters change; search waits 250 ms. Requests are aborted when superseded. A reversed date range is shown as a local validation message.

KPI cards, the primary attention panel, inline SVG latency chart, and status-colored service table provide the morning summary. Per-service explanations use native details/summary disclosures. The table keeps service status and key values visible while the longer signal text is collapsed.

## Verification recorded

- npm test: seven tests passed, zero failed. This output was supplied by the user.
- npm run lint: exited successfully.
- npm run build: production build completed successfully.
- git diff --check passed for the documented changes.

The automated suite covers importer, database, and dashboard data logic. There are no dedicated component or browser automation tests.

## Known limits and next improvements

- Filter selections reset on page refresh; query-string state would make filtered views shareable.
- The API reads the small full dataset before filtering. Keep this for the take-home scale; move filtering/aggregation into SQL if data size grows.
- Review thresholds are shared constants in the current logic rather than service-specific SLOs.
- Data-quality issues are recorded and the UI summarizes known anomalies, but there is no workflow to inspect and resolve individual source rows.
- The project is not deployed. A live URL was deliberately skipped; the public GitHub repository is the submission artifact.

The most valuable next improvement would be per-service SLOs plus a way to review unresolved source-data issues.