import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { normalizeUsageRows } from "../lib/usage-import";
import { prisma } from "../lib/prisma";

async function main() {
  const sourcePath = join(process.cwd(), "data", "service-usage.json");
  const sourceRows: unknown = JSON.parse(await readFile(sourcePath, "utf8"));
  const imported = normalizeUsageRows(sourceRows);

  await prisma.$transaction(async tx => {
    await tx.dataQualityIssue.deleteMany();
    await tx.usageRecord.deleteMany();
    if (imported.records.length) {
      await tx.usageRecord.createMany({ data: imported.records });
    }
    if (imported.issues.length) {
      await tx.dataQualityIssue.createMany({ data: imported.issues });
    }
  });

  const [storedRecords, storedIssues] = await Promise.all([
    prisma.usageRecord.count(),
    prisma.dataQualityIssue.count(),
  ]);
  console.log(JSON.stringify({ ...imported.summary, storedRecords, storedIssues }, null, 2));
}

main()
  .catch(error => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
