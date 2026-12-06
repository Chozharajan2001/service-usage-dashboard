import assert from "node:assert/strict";
import { test } from "node:test";
import { buildUsageDashboard, validateUsageFilters, type UsageMetricRow } from "../lib/usage-dashboard";

const sample: UsageMetricRow[] = [
  { date: "2026-10-01", service: "alpha", region: "us-east", requests: 100, errors: 1, p95Ms: 100, costCents: 50 },
  { date: "2026-10-01", service: "beta", region: "eu-west", requests: 100, errors: 4, p95Ms: 700, costCents: null },
  { date: "2026-10-02", service: "alpha", region: "us-east", requests: 900, errors: 9, p95Ms: null, costCents: 60 },
];

test("filters records and calculates weighted rates while keeping missing p95 unknown", () => {
  const result = buildUsageDashboard(sample, { from: "2026-10-01", to: "2026-10-01", search: "EU" });
  assert.equal(result.records.length, 1);
  assert.equal(result.summary.serviceCount, 1);
  assert.equal(result.summary.errorRate, 0.04);
  assert.equal(result.summary.p95Ms, 700);
  assert.equal(result.summary.p95Service, "beta");
  assert.equal(result.summary.costCents, null);
});

test("validates date order, real calendar dates, known service and unknown parameters", () => {
  assert.ok(validateUsageFilters(new URLSearchParams("from=2026-02-30"), ["alpha"]).error);
  assert.ok(validateUsageFilters(new URLSearchParams("from=2026-10-02&to=2026-10-01"), ["alpha"]).error);
  assert.ok(validateUsageFilters(new URLSearchParams("service=missing"), ["alpha"]).error);
  assert.ok(validateUsageFilters(new URLSearchParams("limit=5"), ["alpha"]).error);
  assert.deepEqual(validateUsageFilters(new URLSearchParams("service=alpha"), ["alpha"]).filters, { service: "alpha" });
});

test("returns an empty summary for a valid filter with no matches", () => {
  const result = buildUsageDashboard(sample, { service: "alpha", from: "2026-11-01" });
  assert.equal(result.records.length, 0);
  assert.equal(result.summary.errorRate, null);
  assert.equal(result.summary.p95Ms, null);
});

test("weights the overall error rate by traffic and flags worsening trends with reasons", () => {
  const rows: UsageMetricRow[] = Array.from({ length: 14 }, (_, index) => ({
    date: `2026-10-${String(index + 1).padStart(2, "0")}`,
    service: "alpha",
    region: "us-east",
    requests: 1000,
    errors: index < 7 ? 4 : 8,
    p95Ms: index < 7 ? 100 : 130,
    costCents: 20,
  }));
  const result = buildUsageDashboard(rows);

  assert.equal(result.summary.errorRate, 0.006);
  assert.equal(result.summary.p95Ms, 130);
  assert.equal(result.serviceSummaries[0].attentionReasons.some(reason => reason.includes("Error rate rose 100%")), true);
  assert.equal(result.serviceSummaries[0].attentionReasons.some(reason => reason.includes("Average daily p95 rose 30%")), true);
});
