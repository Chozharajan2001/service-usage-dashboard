# Phase 4 — Dashboard design

**Status: approved for implementation.** On 2026-12-06, the user authorized continuing into implementation after reviewing the dashboard sample and audit. This document records the agreed visual system and page behavior for Phase 5.

## Design direction

- **Style:** Swiss/editorial information hierarchy with Flat 2.0 controls. Use a clear grid, strong type hierarchy, restrained dividers, and limited elevation. The data and actions remain the visual focus.
- **Default palette:** Indigo + lilac for brand surfaces, filter selection, and the trend chart. Use semantic colors consistently: red for attention, amber for watch, and green for within limits. Status categories also have text labels, so color is never the only cue.
- **Typography:** Space Grotesk for headings, Manrope for body copy, and DM Mono for numeric values. Use tabular figures for metric alignment.
- **Spacing and shape:** 4/8/12/16/24/32/48 px spacing scale; 6 px control corners; 9–10 px summary and alert corners; thin dividers; subtle elevation only on summary surfaces.
- **Implementation system:** Tailwind utilities with a small semantic CSS-token set for brand, status, surfaces, text, borders, spacing, type, and radii. Build only the page-specific pieces listed below; no UI kit or general component catalogue.

## Page hierarchy

1. Daily brief heading and data date.
2. Compact filter toolbar with selected filters visible as chips and result count on one line where space allows.
3. Three headline signals: services needing attention, request-weighted error rate, and highest valid daily p95 with its service/date.
4. Primary attention callout with threshold and trend reasons; a secondary note for another flagged service or a watch-only trend.
5. Search daily p95 trend for the latest 14 data days, including the 500 ms reference threshold.
6. Complete service table, sorted with attention items first, followed by the source-data quality note.

The default view includes all services; filters refine the overview. The p95 headline is the maximum valid **daily** p95 in the selected data, not a combined interval percentile.

## Color and data visualization

- Tint table rows by status: soft red for attention, soft amber for watch, and very light green for within limits. Match each row with a colored status pill and a narrow leading edge.
- Keep all service names, regions, values, and other table-row copy in dark ink on the pale status tints. Do not use white body text on tinted rows; status pills use a pale semantic fill with dark semantic text so row readability remains clear.
- Add small proportional bars beneath error-rate and p95 values. Their reference scales are 0–1.2% and 0–1,500 ms; preserve the exact numeric values and show the scale in a legend.
- Carry red attention accents into the attention KPI and primary alert. Use green on the overall error-rate summary and red on the high-p95 summary.
- Use a circular 2-of-8 attention indicator and a 14-day p95 bar chart. Keep the actual chart values, date labels, and threshold visible; chart color follows the selected brand palette.
- Give the source-quality note a distinct information accent so the unresolved `Payments-API` row is not hidden in footnotes.

## Filters and responsive behavior

- Keep the filter controls out of the permanent page flow. A compact `Filters` control opens an anchored popover on click, tap, or keyboard activation; hover alone never opens it.
- Show the selected service and date range as chips beside the trigger. The service/date/search controls live inside the popover.
- Apply service/date changes when the date range is valid; debounce search before requesting results. Keep the last valid results visible while an invalid range is corrected.
- Mirror applied, non-default criteria in removable chips. Offer a clear-all action only when a non-default filter is active; the default service/date context is labeled as the current view.
- Close the popover with Done, Escape, or an outside click, and restore focus to the trigger after keyboard dismissal. Done closes the panel; field changes are applied through the filter behavior above.
- On narrow screens, allow the toolbar/chips to wrap, stack KPI summaries, and change the filter fields to one column below 520 px. Keep horizontal scrolling confined to the service table and show a cue that Spend and Status are off-screen; avoid making the rest of the page wider than the viewport.

## Accessibility and states

- Use native form controls with visible labels, keyboard access, and visible focus.
- Maintain readable text contrast and pair status colors with text labels and legend entries.
- Preserve loading, API error, empty-filter, and missing-metric states in the implementation.
- Keep coarse-pointer targets at least 44 px where practical.

### Contrast check

A WCAG relative-luminance calculation on the sample's text/background pairs gives at least 4.97:1 for brand and muted text across all three palette options. Status-pill text is at least 4.86:1 (amber; red is 5.00:1 and green is 6.14:1). These pairs clear the 4.5:1 AA target for normal text. This checks the chosen color pairs, not every rendered UI state; recheck the implementation if tokens or surfaces change.

## UI/UX audit of the attached capture

The audit used the user's 603 px-wide screenshot plus the current sample source.

- **High — KPI density at tablet width:** the three-column KPI grid remained active at 603 px, crushing the attention card and wrapping its service names into a tall, narrow column. The sample now switches to two columns below 760 px, spans the attention card across both, then stacks all three below 520 px.
- **High — filter count had no clear meaning:** `Filters 3` appeared beside two context chips, including `All services`, while Search was empty. The badge is removed; the row is labeled `Current view` and shows `8 services` once, without repeating `30 days` beside the date chip.
- **Medium — repeated attention total:** `2` appeared in both the ring center and `2 of 8`. The ring remains a part-to-whole visual, with the numeric total shown once.
- **Medium — alert count obscured its evidence:** `4 signals` was derived from two threshold breaches and two worsening trends, but only the trend reasons were itemized and the limits were called “agreed.” The sample now says `2 breaches · 2 worsening trends` and shows the 1.00% error and 500 ms p95 limits explicitly.
- **Medium — sample data looked live:** the green status dot suggested a live/healthy state beside a static sample. It is removed.
- **Medium — filter scope and prototype behavior disagreed:** the popover intro omitted Search and helper copy claimed the dashboard updated, although this visual-only sample only opens/closes the panel. The intro now names all three filter types and the false update claim is removed. The real interaction is defined above; the implementation connects the fields to the API.
- **Medium — table overflow could clip columns:** non-wrapping table columns sat in a wrapper that hid overflow above 760 px. The wrapper now scrolls horizontally only when needed at every width.
- **Medium — sideways table scrolling was undiscoverable:** at 603 px, Spend and Status were beyond the visible columns with no swipe cue. A narrow-screen hint now calls out both columns.
- **Medium — small labels and short controls:** table headers, region labels, legend, and footer used 10 px text; filter inputs and Done were 38/36 px high. Key supporting text is now 11–12 px and the primary controls are at least 44 px, with a visible keyboard focus ring.
- **Medium — default filter looked selected:** the `All services` chip had the brand-selected fill even though it was the default. Context chips are now neutral; the brand fill is reserved for non-default active filters.
- **Low — typography choice labels hid a font role:** the default picker name omitted Manrope even though it was the body face. The labels now spell out display/body/metric roles.
- **Low — redundant duration and status cues:** `30 days` appeared in the header, date chip, and result count; the header's green dot also resembled a live-state indicator. The header now says only `Sample dataset` and the count says only `8 services`.

Color semantics otherwise agree: red identifies attention, amber identifies watch, green means within the agreed hard limits, and Indigo identifies brand/series. The 0.83% error row remains green because no early-warning threshold has been defined; a near-limit alert requires an explicit product threshold.

Two apparent color/number conflicts are intentional and should stay labeled: the green 0.38% KPI is the request-weighted overall error rate, while Search's red 1.14% is a service-level breach; and 1,389 ms is repeated in the KPI, alert, and trend because each gives a different context (worst value, reason to act, and plotted peak). Do not remove the “overall” or `Search` labels when implementing.

- **Medium - threshold severity contradicted itself:** the sample marked Reports as an amber watch even though its 1,032 ms p95 exceeds the shared 500 ms review limit; its 0.98% error rate remains below the 1.00% limit. Reports is now marked Attention in the callout and table, while its error-rate bar stays green and its p95 bar is red. The same rule applies in the live dashboard.

### Remaining design caveats

- The visual sample does not yet depict loading, API error, no-results, or missing-metric states. The spec defines them: skeletons without fake zeroes; an error with Retry; an empty state that preserves filters and offers Clear; and `Not reported` for missing values.
- `media-resize` at 0.83% remains green/within limits because the agreed hard error threshold is 1%. No near-limit warning threshold exists, so the design does not invent one; define it only if operations should be warned before the hard limit.
- The sample's filter fields do not change the static metrics. Its visible values demonstrate layout; only popover open/close is wired. The implementation connects the defined filter behavior to the API and keeps chips/results in sync.

## Page-specific component scope

Filter popover and chips; three KPI summaries; attention and watch callouts; p95 trend chart; semantic service table with status pills and metric bars; collapsed per-service signal disclosures; source-quality note; loading, error, empty, and missing-value treatments. Use native controls and small reusable pieces only.

## Git and approval gate

This design spec is committed as a Phase 4 artifact. The user approved proceeding to implementation on 2026-12-06. The user's running checklist remains outside `TAKE_HOME` as requested.
