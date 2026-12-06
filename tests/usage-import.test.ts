import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { normalizeUsageRows } from "../lib/usage-import";

test("imports the supplied dataset and records each observed data issue", async () => {
  const rows: unknown = JSON.parse(await readFile("data/service-usage.json", "utf8"));
  const result = normalizeUsageRows(rows);

  assert.equal(result.summary.sourceRows, 241);
  assert.equal(result.records.length, 239);
  assert.deepEqual(result.summary.issueCounts, {
    AMBIGUOUS_SERVICE_COLLISION: 1,
    EXACT_DUPLICATE: 1,
    MISSING_P95: 2,
    NEGATIVE_COST: 1,
  });
  assert.equal(new Set(result.records.map(row => row.service)).size, 8);
  assert.equal(result.issues.find(issue => issue.code === "AMBIGUOUS_SERVICE_COLLISION")?.sourceService, "Payments-API");
});

test("preserves null latency, converts valid spend to cents, and excludes negative spend", async () => {
  const rows: unknown = JSON.parse(await readFile("data/service-usage.json", "utf8"));
  const result = normalizeUsageRows(rows);
  const missingLatency = result.records.find(row => row.date === "2026-10-05" && row.service === "media-resize");
  const negativeCost = result.records.find(row => row.date === "2026-10-09" && row.service === "search");

  assert.equal(missingLatency?.p95Ms, null);
  assert.equal(missingLatency?.costCents, 7688);
  assert.equal(negativeCost?.costCents, null);
  assert.match(result.issues.find(issue => issue.code === "NEGATIVE_COST")?.rawRecordJson ?? "", /-130\.28/);
});
