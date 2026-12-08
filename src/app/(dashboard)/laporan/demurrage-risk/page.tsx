import { queryDemurrageReport } from "@/lib/report-service";
import { DemurrageReportClient } from "./DemurrageReportClient";

export const dynamic = "force-dynamic";

export default async function LaporanDemurrageRiskPage() {
  const initialStart = "2026-11-01";
  const initialEnd = "2026-12-31";
  const result = await queryDemurrageReport({
    startDate: initialStart,
    endDate: initialEnd,
    risk: "ALL",
  });

  return (
    <DemurrageReportClient
      initialRows={result.ok ? result.rows : []}
      initialStart={initialStart}
      initialEnd={initialEnd}
    />
  );
}
