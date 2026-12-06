import assert from "node:assert/strict";
import { test } from "node:test";
import { prisma } from "../lib/prisma";

test("SQLite contains the normalized data and preserves flagged source rows", async () => {
  try {
    assert.equal(await prisma.usageRecord.count(), 239);
    assert.equal(await prisma.dataQualityIssue.count(), 5);
    assert.equal(await prisma.usageRecord.count({ where: { p95Ms: null } }), 2);

    const collision = await prisma.dataQualityIssue.findFirst({
      where: { code: "AMBIGUOUS_SERVICE_COLLISION" },
    });
    assert.equal(collision?.sourceService, "Payments-API");
    assert.equal(JSON.parse(collision?.rawRecordJson ?? "{}").requests, 588035);

    const negativeCostRow = await prisma.usageRecord.findFirst({
      where: { date: "2026-10-09", service: "search" },
    });
    assert.equal(negativeCostRow?.costCents, null);
  } finally {
    await prisma.$disconnect();
  }
});
