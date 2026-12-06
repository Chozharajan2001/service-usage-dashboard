export type UsageMetricRow = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95Ms: number | null;
  costCents: number | null;
};

export type UsageFilters = {
  from?: string;
  to?: string;
  service?: string;
  search?: string;
};

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function filterUsageRows(rows: UsageMetricRow[], filters: UsageFilters): UsageMetricRow[] {
  const search = filters.search?.trim().toLowerCase();
  return rows.filter(row =>
    (!filters.from || row.date >= filters.from) &&
    (!filters.to || row.date <= filters.to) &&
    (!filters.service || row.service === filters.service) &&
    (!search || `${row.service} ${row.region}`.toLowerCase().includes(search)),
  );
}

type ServiceSummary = {
  service: string;
  requests: number;
  errors: number;
  errorRate: number | null;
  costCents: number | null;
  costComplete: boolean;
  p95Ms: number | null;
  p95Date: string | null;
  attentionReasons: string[];
};

function summarizeService(service: string, rows: UsageMetricRow[]): ServiceSummary {
  const requests = rows.reduce((sum, row) => sum + row.requests, 0);
  const errors = rows.reduce((sum, row) => sum + row.errors, 0);
  const spend = summarizeSpend(rows);
  const p95Rows = rows.filter((row): row is UsageMetricRow & { p95Ms: number } => row.p95Ms !== null);
  const worstP95 = p95Rows.reduce<UsageMetricRow & { p95Ms: number } | null>(
    (worst, row) => !worst || row.p95Ms > worst.p95Ms ? row : worst,
    null,
  );

  return {
    service,
    requests,
    errors,
    errorRate: requests ? errors / requests : null,
    ...spend,
    p95Ms: worstP95?.p95Ms ?? null,
    p95Date: worstP95?.date ?? null,
    attentionReasons: [],
  };
}

function summarizeSpend(rows: UsageMetricRow[]) {
  const knownRows = rows.filter((row): row is UsageMetricRow & { costCents: number } => row.costCents !== null);
  return {
    costCents: knownRows.length ? knownRows.reduce((sum, row) => sum + row.costCents, 0) : null,
    costComplete: knownRows.length === rows.length,
  };
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export function buildUsageDashboard(rows: UsageMetricRow[], filters: UsageFilters = {}) {
  const filtered = filterUsageRows(rows, filters);
  const serviceNames = [...new Set(filtered.map(row => row.service))].sort();
  const availableDates = [...new Set(filtered.map(row => row.date))].sort();
  const summaries = serviceNames.map(service => {
    const serviceRows = filtered.filter(row => row.service === service);
    const summary = summarizeService(service, serviceRows);
    const reasons = summary.attentionReasons;

    if (summary.errorRate !== null && summary.errorRate > 0.01) {
      reasons.push(`Error rate is ${(summary.errorRate * 100).toFixed(2)}%, above 1%.`);
    }
    if (summary.p95Ms !== null && summary.p95Ms > 500) {
      reasons.push(`Daily p95 reached ${summary.p95Ms} ms on ${summary.p95Date}, above 500 ms.`);
    }

    if (availableDates.length >= 14) {
      const previousDates = new Set(availableDates.slice(-14, -7));
      const recentDates = new Set(availableDates.slice(-7));
      const serviceDates = new Set(filtered.filter(row => row.service === service).map(row => row.date));
      if ([...previousDates, ...recentDates].every(date => serviceDates.has(date))) {
        const serviceRowsForWindow = filtered.filter(row => row.service === service);
        const previous = summarizeService(service, serviceRowsForWindow.filter(row => previousDates.has(row.date)));
        const recentRows = serviceRowsForWindow.filter(row => recentDates.has(row.date));
        const recent = summarizeService(service, recentRows);
        const previousP95 = average(serviceRowsForWindow.filter(row => previousDates.has(row.date) && row.p95Ms !== null).map(row => row.p95Ms!));
        const recentP95 = average(recentRows.filter(row => row.p95Ms !== null).map(row => row.p95Ms!));

        if (previous.errorRate !== null && recent.errorRate !== null && previous.errorRate > 0 &&
          recent.errorRate >= previous.errorRate * 1.25 && recent.errorRate - previous.errorRate >= 0.0025) {
          reasons.push(`Error rate rose ${Math.round((recent.errorRate / previous.errorRate - 1) * 100)}% across the latest seven data days.`);
        }
        if (previousP95 !== null && recentP95 !== null && previousP95 > 0 && recentP95 >= previousP95 * 1.25) {
          reasons.push(`Average daily p95 rose ${Math.round((recentP95 / previousP95 - 1) * 100)}% across the latest seven data days.`);
        }
      }
    }
    return summary;
  });

  const requests = filtered.reduce((sum, row) => sum + row.requests, 0);
  const errors = filtered.reduce((sum, row) => sum + row.errors, 0);
  const p95 = filtered.reduce<UsageMetricRow & { p95Ms: number } | null>((worst, row) =>
    row.p95Ms !== null && (!worst || row.p95Ms > worst.p95Ms) ? row as UsageMetricRow & { p95Ms: number } : worst,
  null);
  const spend = summarizeSpend(filtered);

  return {
    filters,
    services: [...new Set(rows.map(row => row.service))].sort(),
    range: { from: availableDates[0] ?? null, to: availableDates.at(-1) ?? null },
    summary: {
      serviceCount: summaries.length,
      attentionCount: summaries.filter(service => service.attentionReasons.length).length,
      requests,
      errors,
      errorRate: requests ? errors / requests : null,
      p95Ms: p95?.p95Ms ?? null,
      p95Service: p95?.service ?? null,
      p95Date: p95?.date ?? null,
      ...spend,
    },
    serviceSummaries: summaries.sort((a, b) => b.attentionReasons.length - a.attentionReasons.length || (b.errorRate ?? -1) - (a.errorRate ?? -1)),
    records: filtered,
  };
}

export function validateUsageFilters(params: URLSearchParams, services: string[]): { filters?: UsageFilters; error?: string } {
  const allowed = new Set(["from", "to", "service", "search"]);
  for (const key of params.keys()) if (!allowed.has(key)) return { error: `Unknown query parameter: ${key}` };

  const fromValues = params.getAll("from");
  const toValues = params.getAll("to");
  const serviceValues = params.getAll("service");
  const searchValues = params.getAll("search");
  if ([fromValues, toValues, serviceValues, searchValues].some(values => values.length > 1)) return { error: "Each query parameter may be provided only once." };

  const [from] = fromValues;
  const [to] = toValues;
  const service = serviceValues[0];
  const search = searchValues[0]?.trim();
  if (from && !isIsoDate(from)) return { error: "from must be a real date in YYYY-MM-DD format." };
  if (to && !isIsoDate(to)) return { error: "to must be a real date in YYYY-MM-DD format." };
  if (from && to && from > to) return { error: "from must be on or before to." };
  if (service && !services.includes(service)) return { error: "service must match a known service." };
  if (search && search.length > 100) return { error: "search must be 100 characters or fewer." };

  return { filters: { ...(from && { from }), ...(to && { to }), ...(service && { service }), ...(search && { search }) } };
}
