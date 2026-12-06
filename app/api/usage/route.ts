import { buildUsageDashboard, validateUsageFilters } from "@/lib/usage-dashboard";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    const rows = await prisma.usageRecord.findMany({
      orderBy: [{ date: "asc" }, { service: "asc" }],
      select: {
        date: true,
        service: true,
        region: true,
        requests: true,
        errors: true,
        p95Ms: true,
        costCents: true,
      },
    });
    const validation = validateUsageFilters(params, [...new Set(rows.map(row => row.service))]);

    if (validation.error) {
      return Response.json({ error: validation.error }, { status: 400 });
    }

    return Response.json(buildUsageDashboard(rows, validation.filters));
  } catch (error) {
    console.error("Failed to load usage dashboard data", error);
    return Response.json({ error: "Usage data is temporarily unavailable." }, { status: 500 });
  }
}
