"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { buildUsageDashboard } from "@/lib/usage-dashboard";

type DashboardData = ReturnType<typeof buildUsageDashboard>;
type Filters = { service: string; from: string; to: string; search: string };
type ServiceSummary = DashboardData["serviceSummaries"][number];

const emptyFilters: Filters = { service: "", from: "", to: "", search: "" };

function formatCount(value: number) {
  return new Intl.NumberFormat("en", { notation: value >= 1_000_000 ? "compact" : "standard", maximumFractionDigits: 2 }).format(value);
}

function formatMoney(cents: number | null) {
  return cents === null ? "Not reported" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(cents / 100);
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

function formatShortDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

function formatReason(reason: string) {
  return reason
    .replace(/\b(\d{3,}) ms\b/g, (_, value: string) => `${Number(value).toLocaleString("en-US")} ms`)
    .replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (_, value: string) => formatDate(value))
    .replace("above 1%.", "above the 1.00% review limit.")
    .replace("above 500 ms.", "above the 500 ms review limit.");
}

function statusFor(service: ServiceSummary) {
  const hasBreach = (service.errorRate ?? 0) > 0.01 || (service.p95Ms ?? 0) > 500;
  if (hasBreach) return { key: "attention", label: "Attention" };
  if (service.attentionReasons.length) return { key: "watch", label: "Watch" };
  return { key: "healthy", label: "Within limits" };
}

function metricBar(value: number | null, max: number, kind: "error" | "latency") {
  if (value === null) return null;
  const width = Math.min((value / max) * 100, 100);
  const tone = kind === "error" ? value > 0.01 ? "danger" : "good" : value > 500 ? "danger" : "good";
  return <span className={`metric-track ${tone}`} aria-hidden="true"><span style={{ width: `${Math.max(width, 2)}%` }} /></span>;
}

function TrendChart({ rows, service }: { rows: DashboardData["records"]; service: string }) {
  const points = rows.filter(row => row.service === service && row.p95Ms !== null).slice(-14);
  if (!points.length) {
    return <div className="chart-empty">No daily p95 readings are available for {service} in this view.</div>;
  }

  const max = Math.max(600, ...points.map(point => point.p95Ms ?? 0)) * 1.12;
  const plot = { left: 38, right: 708, top: 20, bottom: 166 };
  const y = (value: number) => plot.bottom - (value / max) * (plot.bottom - plot.top);
  const step = (plot.right - plot.left) / points.length;
  const barWidth = Math.min(26, step * 0.56);
  const latest = points.at(-1);

  return (
    <div className="chart-wrap">
      <svg className="trend-chart" viewBox="0 0 730 220" role="img" aria-label={`${service} daily p95 latency for ${points.length} data days, with a 500 millisecond review threshold`}>
        <line x1={plot.left} x2={plot.right} y1={y(500)} y2={y(500)} className="threshold-line" />
        <text x={plot.left} y={y(500) - 6} className="threshold-label">500 ms threshold</text>
        {[0, 0.5, 1].map((fraction) => {
          const value = max * fraction;
          const lineY = y(value);
          return <g key={fraction}><line x1={plot.left} x2={plot.right} y1={lineY} y2={lineY} className="chart-grid" /><text x="2" y={lineY + 4} className="axis-label">{Math.round(value)} ms</text></g>;
        })}
        {points.map((point, index) => {
          const value = point.p95Ms ?? 0;
          const barY = y(value);
          const x = plot.left + index * step + (step - barWidth) / 2;
          return <g key={`${point.date}-${point.service}`}>
            <rect x={x} y={barY} width={barWidth} height={plot.bottom - barY} rx="5" className="chart-bar" />
            {(index % Math.max(1, Math.ceil(points.length / 7)) === 0 || index === points.length - 1) && <text x={x + barWidth / 2} y="193" textAnchor="middle" className="axis-label">{formatShortDate(point.date)}</text>}
          </g>;
        })}
      </svg>
      <div className="chart-caption"><span>Daily p95 · latest {points.length} data days</span><strong>{latest?.p95Ms?.toLocaleString("en-US")} ms peak</strong></div>
    </div>
  );
}

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [fullRange, setFullRange] = useState<{ from: string | null; to: string | null }>({ from: null, to: null });
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.service) params.set("service", filters.service);
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.search.trim()) params.set("search", filters.search.trim());
    return params.toString();
  }, [filters]);
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      if (invalidRange) {
        setError("The start date must be on or before the end date.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/usage${query ? `?${query}` : ""}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Usage data could not be loaded.");
        setData(result as DashboardData);
        setFullRange(current => current.from ? current : result.range);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Usage data could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, filters.search ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, filters.search, invalidRange, retry]);

  useEffect(() => {
    if (!filterOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!panelRef.current?.contains(event.target as Node) && !triggerRef.current?.contains(event.target as Node)) setFilterOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFilterOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [filterOpen]);

  const activeFilterCount = Number(Boolean(filters.service)) + Number(Boolean(filters.from || filters.to)) + Number(Boolean(filters.search.trim()));
  const hasCustomFilters = activeFilterCount > 0;
  const defaultFrom = fullRange.from ?? "";
  const defaultTo = fullRange.to ?? "";
  const setFilter = (key: keyof Filters, value: string) => setFilters(current => ({ ...current, [key]: value }));
  const resetFilters = () => setFilters(emptyFilters);
  const chartService = filters.service || (data?.records.some(row => row.service === "search") ? "search" : data?.serviceSummaries[0]?.service ?? "");
  const flagged = data?.serviceSummaries.filter(service => service.attentionReasons.length) ?? [];
  const primaryIssue = flagged[0];
  const primaryStatus = primaryIssue ? statusFor(primaryIssue) : null;
  const primaryBreaches = primaryIssue?.attentionReasons.filter(reason => reason.includes("above 1%") || reason.includes("above 500 ms")).length ?? 0;
  const primaryTrends = primaryIssue ? primaryIssue.attentionReasons.length - primaryBreaches : 0;
  const regionByService = new Map<string, string>();
  for (const record of data?.records ?? []) {
    const regions = regionByService.get(record.service)?.split(", ") ?? [];
    if (!regions.includes(record.region)) regionByService.set(record.service, [...regions, record.region].join(", "));
  }

  const dateLabel = filters.from || filters.to
    ? `${formatShortDate(filters.from || defaultFrom)}–${formatShortDate(filters.to || defaultTo)}`
    : `${formatShortDate(defaultFrom)}–${formatShortDate(defaultTo)}`;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#top" aria-label="Steady operations dashboard home"><span className="brand-mark">S</span><span>Steady</span><span className="brand-divider">/</span><span className="brand-section">Operations</span></a>
          <div className="topmeta">Sample dataset <span className="meta-divider">·</span>{fullRange.from && fullRange.to ? `${formatDate(fullRange.from)} – ${formatDate(fullRange.to)}` : "Loading data"}</div>
        </div>
      </header>

      <main id="top" className="dashboard">
        <section className="page-heading" aria-labelledby="page-title">
          <div><p className="eyebrow">Daily operations brief</p><h1 id="page-title">Service usage</h1><p className="lede">A clear read on reliability, latency, and spend across your services.</p></div>
          <div className="data-stamp"><span>Latest data</span><strong>{formatDate(fullRange.to)}</strong></div>
        </section>

        <section className="filter-toolbar" aria-label="Dashboard filters">
          <div className="filter-anchor">
            <button ref={triggerRef} type="button" className="filter-trigger" aria-expanded={filterOpen} aria-controls="filter-panel" onClick={() => setFilterOpen(open => !open)}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M5.5 10h9M8 15h4" /></svg>Filters{activeFilterCount > 0 && <span className="filter-count">{activeFilterCount}</span>}
            </button>
            {filterOpen && <div id="filter-panel" ref={panelRef} className="filter-panel" role="region" aria-label="Filter usage data">
              <div className="panel-heading"><div><strong>Refine this view</strong><span>Filter by service, date range, or service and region.</span></div><button type="button" className="icon-button" onClick={() => { setFilterOpen(false); triggerRef.current?.focus(); }} aria-label="Close filters">×</button></div>
              <div className="filter-fields">
                <label className="field"><span>Service</span><select value={filters.service} onChange={event => setFilter("service", event.target.value)}><option value="">All services</option>{data?.services.map(service => <option key={service} value={service}>{service}</option>)}</select></label>
                <label className="field"><span>From</span><input type="date" value={filters.from || defaultFrom} min={fullRange.from ?? undefined} max={filters.to || fullRange.to || undefined} onChange={event => setFilter("from", event.target.value === defaultFrom ? "" : event.target.value)} /></label>
                <label className="field"><span>To</span><input type="date" value={filters.to || defaultTo} min={filters.from || fullRange.from || undefined} max={fullRange.to ?? undefined} onChange={event => setFilter("to", event.target.value === defaultTo ? "" : event.target.value)} /></label>
                <label className="field field-search"><span>Search</span><input type="search" value={filters.search} maxLength={100} placeholder="Service or region" onChange={event => setFilter("search", event.target.value)} /></label>
              </div>
              <div className="panel-footer"><span>Changes apply automatically</span><div>{hasCustomFilters && <button type="button" className="text-button" onClick={resetFilters}>Clear all</button>}<button type="button" className="done-button" onClick={() => { setFilterOpen(false); triggerRef.current?.focus(); }}>Done</button></div></div>
            </div>}
          </div>
          <div className="active-filters" aria-label="Current filters">
            <span className="current-view-label">Current view</span>
            {filters.service ? <button type="button" className="filter-chip active" onClick={() => setFilter("service", "")}><span className="chip-kind">Service</span>{filters.service}<span aria-hidden="true">×</span><span className="sr-only">Remove service filter</span></button> : <span className="filter-chip"><span className="chip-kind">Service</span>All services</span>}
            {filters.from || filters.to ? <button type="button" className="filter-chip active" onClick={() => { setFilter("from", ""); setFilter("to", ""); }}><span className="chip-kind">Dates</span>{dateLabel}<span aria-hidden="true">×</span><span className="sr-only">Remove date filter</span></button> : <span className="filter-chip"><span className="chip-kind">Dates</span>{dateLabel}</span>}
            {filters.search.trim() && <button type="button" className="filter-chip active" onClick={() => setFilter("search", "")}><span className="chip-kind">Search</span>{filters.search.trim()}<span aria-hidden="true">×</span><span className="sr-only">Remove search filter</span></button>}
          </div>
          <span className="result-count" aria-live="polite">{loading && data ? "Updating…" : `${data?.summary.serviceCount ?? 0} ${data?.summary.serviceCount === 1 ? "service" : "services"}`}</span>
        </section>

        {error && <div className="error-banner" role="alert"><div><strong>{data ? "Couldn’t update this view" : "Couldn’t load usage data"}</strong><span>{error}</span></div><button type="button" className="retry-button" onClick={() => setRetry(value => value + 1)}>Retry</button></div>}

        <section className="summary-grid" aria-label="Key service signals" aria-busy={loading && !data}>
          {data ? <>
            <article className="summary-card summary-attention"><div className="summary-label">Services needing attention</div><div className="attention-kpi"><div className="attention-ring" style={{ "--ring-fill": `${data.summary.serviceCount ? data.summary.attentionCount / data.summary.serviceCount * 100 : 0}%` } as CSSProperties} role="img" aria-label={`${data.summary.attentionCount} of ${data.summary.serviceCount} services need attention`}><span /></div><div><strong className="summary-value value-danger">{data.summary.attentionCount}<small> of {data.summary.serviceCount}</small></strong><p className="summary-context">{data.summary.attentionCount ? "Review flagged services" : "All services within limits"}</p></div></div></article>
            <article className="summary-card summary-rate"><div className="summary-label">Overall error rate</div><strong className="summary-value">{data.summary.errorRate === null ? "Not reported" : `${(data.summary.errorRate * 100).toFixed(2)}%`}</strong><p className="summary-context">Request-weighted across <strong>{formatCount(data.summary.requests)}</strong> requests</p>{data.summary.errorRate !== null && <p className="summary-footnote">{formatCount(data.summary.errors)} errors · 1.00% review limit</p>}</article>
            <article className="summary-card summary-latency"><div className="summary-label">Highest daily p95</div><strong className="summary-value">{data.summary.p95Ms === null ? "Not reported" : <>{data.summary.p95Ms.toLocaleString("en-US")}<small> ms</small></>}</strong><p className="summary-context">{data.summary.p95Service ?? "No service reported"}{data.summary.p95Date ? ` · ${formatDate(data.summary.p95Date)}` : ""}</p><p className="summary-footnote">500 ms review limit</p></article>
          </> : <><div className="skeleton-card" /><div className="skeleton-card" /><div className="skeleton-card" /></>}
        </section>

        {data ? (primaryIssue ? <section className={`issue-card ${primaryStatus?.key === "attention" ? "issue-danger" : "issue-watch"}`} aria-labelledby="issue-title">
          <div className="issue-meta"><span>{primaryStatus?.label === "Attention" ? "Needs attention" : "Trend watch"}</span><span>{primaryBreaches} {primaryBreaches === 1 ? "breach" : "breaches"} · {primaryTrends} worsening {primaryTrends === 1 ? "trend" : "trends"}</span></div>
          <h2 id="issue-title">{primaryIssue.service} {primaryStatus?.key === "attention" ? "is over its review limit" : "is trending worse"}</h2>
          <p className="issue-copy">{primaryIssue.attentionReasons.map(formatReason).join(" ")}</p>
          {flagged.length > 1 && <p className="additional-flags"><strong>Also flagged:</strong> {flagged.slice(1).map(service => service.service).join(", ")}</p>}
          <a className="issue-link" href="#service-breakdown">Review service breakdown <span aria-hidden="true">↓</span></a>
        </section> : <section className="issue-card issue-clear"><div className="issue-meta"><span>All clear</span></div><h2 id="issue-title">No services need attention</h2><p className="issue-copy">No error-rate, latency, or worsening-trend signals crossed the review rules in this date range.</p></section>) : null}

        {data && <section className="trend-card" aria-labelledby="trend-title">
          <div className="section-heading"><div><p className="eyebrow">Reliability trend</p><h2 id="trend-title">{chartService || "Service"} latency trend</h2><p className="section-subtitle">Daily p95 readings · review threshold at 500 ms</p></div><span className="chart-key"><i aria-hidden="true" />Daily p95</span></div>
          <TrendChart rows={data.records} service={chartService} />
        </section>}

        <section id="service-breakdown" className="services-section" aria-labelledby="services-title">
          <div className="section-heading services-heading"><div><p className="eyebrow">Complete service view</p><h2 id="services-title">Service breakdown</h2><p className="section-subtitle">Ranked by current attention signals, then error rate.</p></div>{data && <span className="table-count">{data.serviceSummaries.length} {data.serviceSummaries.length === 1 ? "service" : "services"}</span>}</div>
          <p className="table-scroll-hint">Swipe horizontally to see Spend and Status.</p>
          {data && data.serviceSummaries.length === 0 ? <div className="empty-state"><div className="empty-icon" aria-hidden="true">⌕</div><h3>No services match these filters</h3><p>Try a different service, date range, or search.</p><button type="button" className="done-button" onClick={resetFilters}>Clear filters</button></div> : data ? <>
            <div className="table-wrap" role="region" aria-label="Service breakdown table" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Service</th><th scope="col" className="numeric">Requests</th><th scope="col" className="numeric">Error rate</th><th scope="col" className="numeric">Peak daily p95</th><th scope="col" className="numeric">Spend</th><th scope="col">Status</th></tr></thead>
                <tbody>{data.serviceSummaries.map(service => {
                  const status = statusFor(service);
                  return <tr key={service.service} className={`service-row row-${status.key}`}>
                    <td><strong className="service-name">{service.service}</strong><span className="service-region">{regionByService.get(service.service) || "Region not reported"}</span>{service.attentionReasons.length > 0 && <details className="service-signals"><summary>View {service.attentionReasons.length} {service.attentionReasons.length === 1 ? "signal" : "signals"}</summary><ul>{service.attentionReasons.map(reason => <li key={reason}>{formatReason(reason)}</li>)}</ul></details>}</td>
                    <td className="numeric">{formatCount(service.requests)}</td>
                    <td className="numeric metric-cell">{service.errorRate === null ? <span className="not-reported">Not reported</span> : <><span>{(service.errorRate * 100).toFixed(2)}%</span>{metricBar(service.errorRate, 0.012, "error")}</>}</td>
                    <td className="numeric metric-cell">{service.p95Ms === null ? <span className="not-reported">Not reported</span> : <><span>{service.p95Ms.toLocaleString("en-US")} ms</span>{metricBar(service.p95Ms, 1500, "latency")}</>}</td>
                    <td className="numeric">{formatMoney(service.costCents)}{!service.costComplete && <span className="spend-incomplete" title="At least one source cost is invalid or unavailable">partial</span>}</td>
                    <td><span className={`status-pill ${status.key}`}>{status.label}</span></td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
            <div className="table-legend" aria-label="Table legend"><span><i className="legend-dot danger" />Attention</span><span><i className="legend-dot watch" />Watch</span><span><i className="legend-dot good" />Within limits</span><span className="legend-scale">Bars scale to 1.2% error · 1,500 ms p95. Partial spend excludes invalid or missing source costs.</span></div>
          </> : <div className="table-loading" aria-label="Loading service breakdown"><span /><span /><span /><span /></div>}
        </section>

        <aside className="quality-note"><span className="quality-icon" aria-hidden="true">i</span><p><strong>Data note</strong> One ambiguous “Payments-API” source row is excluded from service metrics; missing values remain unknown.</p></aside>
        <footer className="page-footer"><span>Steady · Operations brief</span><span>Source: sample service usage dataset</span></footer>
      </main>
    </div>
  );
}
