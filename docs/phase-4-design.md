# Phase 4 — Dashboard design

**Status: pending the user's overall design approval.** This document records the proposed visual system and page behavior for implementation. It is a Phase 4 design artifact only; do not begin the frontend implementation in Phase 5 until the user approves the sample and this direction.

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
4. Primary attention callout with threshold and trend reasons; secondary watch note.
5. Search daily p95 trend for the latest 14 data days, including the 500 ms reference threshold.
6. Complete service table, sorted with attention items first, followed by the source-data quality note.

The default view includes all services; filters refine the overview. The p95 headline is the maximum valid **daily** p95 in the selected data, not a combined interval percentile.

## Color and data visualization

- Tint table rows by status: soft red for attention, soft amber for watch, and very light green for within limits. Match each row with a colored status pill and a narrow leading edge.
- Add small proportional bars beneath error-rate and p95 values. Their reference scales are 0–1.2% and 0–1,500 ms; preserve the exact numeric values and show the scale in a legend.
- Carry red attention accents into the attention KPI and primary alert. Use green on the overall error-rate summary and red on the high-p95 summary.
- Use a circular 2-of-8 attention indicator and a 14-day p95 bar chart. Keep the actual chart values, date labels, and threshold visible; chart color follows the selected brand palette.
- Give the source-quality note a distinct information accent so the unresolved `Payments-API` row is not hidden in footnotes.

## Filters and responsive behavior

- Keep the filter controls out of the permanent page flow. A compact `Filters` control opens an anchored popover on click, tap, or keyboard activation; hover alone never opens it.
- Show the selected service and date range as chips beside the trigger. The service/date/search controls live inside the popover.
- Close the popover with its Done button, Escape, or an outside click, and restore focus to the trigger after keyboard dismissal.
- On narrow screens, allow the toolbar/chips to wrap, stack KPI summaries, and change the filter fields to one column below 520 px. Keep the service table readable with horizontal scrolling; avoid making the rest of the page wider than the viewport.

## Accessibility and states

- Use native form controls with visible labels, keyboard access, and visible focus.
- Maintain readable text contrast and pair status colors with text labels and legend entries.
- Preserve loading, API error, empty-filter, and missing-metric states in the implementation.
- Keep coarse-pointer targets at least 44 px where practical.

### Contrast check

A WCAG relative-luminance calculation on the sample's text/background pairs gives at least 4.97:1 for brand and muted text across all three palette options. Status-pill text is at least 4.86:1 (amber; red is 5.00:1 and green is 6.14:1). These pairs clear the 4.5:1 AA target for normal text. This checks the chosen color pairs, not every rendered UI state; recheck the implementation if tokens or surfaces change.

## Page-specific component scope

Filter popover and chips; three KPI summaries; attention and watch callouts; p95 trend chart; semantic service table with status pills and metric bars; source-quality note; loading, error, empty, and missing-value treatments. Use native controls and small reusable pieces only.

## Git and approval gate

This design spec is committed as a documentation-only Phase 4 artifact. The frontend page, styles, and client interactions remain unimplemented. After the user approves the sample and direction, Phase 5 can implement this spec and the approval/design decisions can be referenced in the implementation commit. The user's running checklist remains outside `TAKE_HOME` as requested.
