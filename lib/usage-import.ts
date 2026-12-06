export type RawUsageRow = {
  date?: unknown;
  service?: unknown;
  region?: unknown;
  requests?: unknown;
  errors?: unknown;
  p95_ms?: unknown;
  cost_usd?: unknown;
};

export type UsageRecordInput = {
  sourceRow: number;
  date: string;
  service: string;
  sourceService: string;
  region: string;
  requests: number;
  errors: number;
  p95Ms: number | null;
  costCents: number | null;
};

export type DataQualityIssueInput = {
  sourceRow: number;
  date: string;
  sourceService: string;
  code: string;
  message: string;
  rawRecordJson: string;
};

export type ImportResult = {
  records: UsageRecordInput[];
  issues: DataQualityIssueInput[];
  summary: {
    sourceRows: number;
    metricRows: number;
    issueCounts: Record<string, number>;
  };
};

type Candidate = {
  record: UsageRecordInput;
  raw: RawUsageRow;
  fingerprint: string;
};

function fail(sourceRow: number, message: string): never {
  throw new Error(`Invalid service usage source row ${sourceRow}: ${message}`);
}

function parseCandidate(raw: RawUsageRow, sourceRow: number): Candidate {
  if (typeof raw.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) {
    return fail(sourceRow, "date must use YYYY-MM-DD format");
  }
  const parsedDate = new Date(`${raw.date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== raw.date) {
    return fail(sourceRow, "date is not a valid calendar date");
  }
  if (typeof raw.service !== "string" || !raw.service.trim()) {
    return fail(sourceRow, "service must be a non-empty string");
  }
  if (typeof raw.region !== "string" || !raw.region.trim()) {
    return fail(sourceRow, "region must be a non-empty string");
  }
  if (!Number.isInteger(raw.requests) || (raw.requests as number) < 0) {
    return fail(sourceRow, "requests must be a non-negative integer");
  }
  if (!Number.isInteger(raw.errors) || (raw.errors as number) < 0) {
    return fail(sourceRow, "errors must be a non-negative integer");
  }
  if ((raw.errors as number) > (raw.requests as number)) {
    return fail(sourceRow, "errors cannot exceed requests");
  }
  if (raw.p95_ms != null && (!Number.isInteger(raw.p95_ms) || (raw.p95_ms as number) < 0)) {
    return fail(sourceRow, "p95_ms must be null or a non-negative integer");
  }
  if (typeof raw.cost_usd !== "number" || !Number.isFinite(raw.cost_usd)) {
    return fail(sourceRow, "cost_usd must be a finite number");
  }
  if (Math.abs(raw.cost_usd * 100 - Math.round(raw.cost_usd * 100)) > 1e-7) {
    return fail(sourceRow, "cost_usd must have no more than two decimal places");
  }

  const sourceService = raw.service.trim();
  const service = sourceService.toLowerCase();
  const p95Ms = raw.p95_ms == null ? null : (raw.p95_ms as number);
  const costCents = raw.cost_usd < 0 ? null : Math.round(raw.cost_usd * 100);
  const record: UsageRecordInput = {
    sourceRow,
    date: raw.date,
    service,
    sourceService,
    region: raw.region.trim(),
    requests: raw.requests as number,
    errors: raw.errors as number,
    p95Ms,
    costCents,
  };

  return {
    record,
    raw,
    fingerprint: JSON.stringify([
      raw.date,
      sourceService,
      record.region,
      record.requests,
      record.errors,
      p95Ms,
      raw.cost_usd,
    ]),
  };
}

export function normalizeUsageRows(rows: unknown): ImportResult {
  if (!Array.isArray(rows)) throw new Error("Service usage dataset must be a JSON array");

  const issues: DataQualityIssueInput[] = [];
  const candidates: Candidate[] = [];
  const firstByFingerprint = new Map<string, number>();

  const addIssue = (candidate: Candidate, code: string, message: string) => {
    issues.push({
      sourceRow: candidate.record.sourceRow,
      date: candidate.record.date,
      sourceService: candidate.record.sourceService,
      code,
      message,
      rawRecordJson: JSON.stringify(candidate.raw),
    });
  };

  rows.forEach((raw, index) => {
    const candidate = parseCandidate(raw as RawUsageRow, index + 1);
    const firstRow = firstByFingerprint.get(candidate.fingerprint);
    if (firstRow != null) {
      addIssue(candidate, "EXACT_DUPLICATE", `Exact duplicate of source row ${firstRow}; skipped.`);
      return;
    }
    firstByFingerprint.set(candidate.fingerprint, candidate.record.sourceRow);
    candidates.push(candidate);
  });

  const groups = new Map<string, Candidate[]>();
  for (const candidate of candidates) {
    const key = `${candidate.record.date}|${candidate.record.service}`;
    const group = groups.get(key) ?? [];
    group.push(candidate);
    groups.set(key, group);
  }

  const records: UsageRecordInput[] = [];
  for (const group of groups.values()) {
    let accepted: Candidate[];
    if (group.length === 1) {
      accepted = group;
    } else {
      const exactCanonical = group.filter(c => c.record.sourceService === c.record.service);
      accepted = exactCanonical.length === 1 ? exactCanonical : [];
      const rejected = group.filter(c => !accepted.includes(c));
      for (const candidate of rejected) {
        addIssue(
          candidate,
          "AMBIGUOUS_SERVICE_COLLISION",
          accepted.length
            ? `Conflicts with canonical service row ${accepted[0].record.sourceRow}; excluded pending review.`
            : "Multiple conflicting rows normalize to the same date and service; all were excluded pending review.",
        );
      }
    }

    for (const candidate of group) {
      if (candidate.record.p95Ms === null) {
        addIssue(candidate, "MISSING_P95", "p95 latency is missing; preserved as unknown.");
      }
      if ((candidate.raw.cost_usd as number) < 0) {
        addIssue(candidate, "NEGATIVE_COST", "Negative cost excluded from spend totals; preserved in the raw row.");
      }
    }
    records.push(...accepted.map(candidate => candidate.record));
  }

  records.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  issues.sort((a, b) => a.sourceRow - b.sourceRow || a.code.localeCompare(b.code));
  const issueCounts: Record<string, number> = {};
  for (const issue of issues) issueCounts[issue.code] = (issueCounts[issue.code] ?? 0) + 1;

  return {
    records,
    issues,
    summary: { sourceRows: rows.length, metricRows: records.length, issueCounts },
  };
}
