# Dashboard design decisions

## Product goal

The page is a ten-minute morning brief for an operations lead. It should answer three questions quickly: which services need attention, how reliable the current selection is, and what changed enough to investigate.

The design puts the most actionable information first and keeps detailed evidence available without making every table row tall.

## Reading order

1. Page title and latest sample date.
2. Compact filter control, selected filter chips, and result count.
3. Three key signals: services needing attention, request-weighted error rate, and highest daily p95.
4. The leading attention summary with its reasons and any other flagged services.
5. A daily p95 chart for the selected/default service, including the 500 ms review line.
6. The full service table and data-quality note.

## Visual system

- Indigo/lilac identifies the product and selected controls.
- Red means a hard review threshold is crossed; amber means a worsening trend; green means no current signal crossed the demo limits.
- Every status color is paired with visible text. Table values use dark text on pale status tints.
- Space Grotesk is used for headings, Manrope for body text and controls, and DM Mono for numeric metrics.
- Core tokens are background #f7f6fc, surface #ffffff, ink #29253d, muted text #696579, brand #5546cf, attention #a9433d, watch #875817, and within-limits #286950.
- Numeric columns use tabular figures. Table bars provide comparison at a glance while printed values remain authoritative.
- The attention ring provides a part-to-whole view; the latency chart shows direction over time.

## Interaction and responsive behavior

The filter panel is a click/tap popover, not a permanently open form. Service, date range, and search criteria appear as chips in the page toolbar. Users can remove active chips or clear all filters.

The page and KPI cards adapt to narrow screens. Horizontal scrolling is constrained to the service table, with a cue for columns outside the initial viewport. Table details are collapsed into native View signals disclosures so users can expand only the explanation they need.

## Accessibility decisions

Use labeled native form controls, keyboard-operable buttons and disclosures, visible focus indicators, and text labels for every status. Keep text contrast readable against semantic row colors. Loading, error, empty-result, and missing-value states are explicit; missing values are never shown as zero.

## Deliberate trade-offs

There is no near-limit warning band. A service below the hard error-rate threshold stays within limits unless the trend rule flags it; adding a warning band without an agreed operational threshold would invent policy.

The chart uses inline SVG instead of a charting dependency. The table remains the complete metric view; the chart is a compact supplement for latency trends.
