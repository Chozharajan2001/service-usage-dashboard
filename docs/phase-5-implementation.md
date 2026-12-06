# Phase 5 — Frontend implementation

**Status:** Implemented and verified on 2026-12-06.

## Implementation decisions

- **Client state:** Keep service, date, and search filter state in the dashboard page using React state. The existing `GET /api/usage` endpoint remains the source of summaries and filtered records. Do not add Redux, Zustand, or a query-state package for this single-screen flow.
- **Fetching:** Re-request the API when filters change, debounce non-empty search by 250 ms, abort an in-flight request when a newer view replaces it, and retain the last successful results while an update is pending or fails.
- **Filter behavior:** Show the full dataset date span as the default context. Apply service and date changes immediately; treat a reversed date range as a local validation error; keep the applied context visible in removable chips. Close the popover with Done, Escape, or an outside click; Escape and Done restore focus to the trigger.
- **Touch targets:** Keep primary controls at least 44 px high; expand filter dismissal and removable-chip targets to 44 px on coarse-pointer devices.
- **Visual system:** Use semantic CSS tokens and page-specific component classes with the already installed Tailwind CSS foundation. Keep the chosen Space Grotesk, Manrope, and DM Mono type roles through `next/font`; no npm packages were added.
- **Table readability:** Keep row names, regions, reasons, and values dark on pale red, amber, and green row tints. Status pills also use dark text on pale semantic fills. White text is reserved for dark brand controls outside the table. Rendered row copy measured 13.28:1 on the attention tint and 13.50:1 on the healthy tint.
- **Consistent severity:** Reports reaches 1,032 ms p95, above the shared 500 ms limit, so it is marked `Attention` in both the dashboard and sample. Its 0.98% error rate stays within the 1.00% limit and uses a green metric bar. The sample no longer labels the service `Watch` or colors its in-limit error rate amber.
- **Muted text contrast:** Darken the muted token to `#696579` so it reaches at least 4.95:1 on the lilac top bar (and 5.23:1 or better on the other main surfaces), clearing WCAG AA for normal text.
- **Visualization:** Draw the 14-day daily-p95 series with inline SVG and no chart dependency. Keep one brand color for the series and use the red dashed 500 ms threshold for the review boundary; do not encode unapproved near-limit thresholds into bar colors.
- **States:** Show skeletons during the first load, a retryable message after API errors, a filter-preserving empty state, and `Not reported` for null metrics. Keep the source-quality issue visible below the table.
- **Database startup:** `predev` and `prestart` both run `npm run db:setup` before Next.js starts. The seed imports the checked-in JSON into SQLite, so local and production starts show populated data without a dashboard action. This is safe here because the assessment dataset is read-only and the seed deliberately replaces its rows at each start.

## Verification recorded

- `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass.
- `npm test` passes all seven data import, database, API logic, and aggregation tests.
- Live API checks returned HTTP 200 for the default view and HTTP 400 for an invalid date. A combined service/date/search view returned one matching service and the expected narrowed totals.
- Browser review at 390 px confirmed the page has no horizontal overflow; the table alone scrolls horizontally. The table text remains dark on tinted rows.
- Browser interaction review confirmed service/date/search filters combine, an unmatched search shows the empty state without losing the selected date context, Clear all returns all eight services, and Escape closes the filter panel and restores trigger focus.
- Browser console review returned no errors or warnings.

## Known limitations

- Spend summaries expose both the known amount and a completeness flag. When any selected source row has an unknown or excluded cost, the service-table amount is labeled `partial`; invalid cost is not treated as zero or hidden inside a complete-looking total.
- Per-service alert explanations use a native `<details>` disclosure in the first table column. Status and headline metrics remain visible while the longer error and trend explanations are collapsed by default.
- Final verification after these changes: `npm test` passed all seven tests; `npm run lint` and `npm run build` both exited successfully. The user ran the test suite; Codex ran lint and production build.
- The final implementation was committed as `e5fd273` and pushed to the public `main` branch.
- Public deployment notes use a persistent SQLite disk and run initialization in the service start lifecycle; a separate pre-deploy command would not populate the mounted disk on Render.

- Filter state is local to the page and resets on refresh; a shareable URL is a reasonable follow-up if time allows.
- The 239-row local dataset does not need authentication, caching, Redis, or rate limiting. The API still returns generic errors and logs server-side failures.
- Accessibility was checked with native semantics, keyboard interaction, focus visibility, and computed color contrast. No external automated accessibility suite was added.
