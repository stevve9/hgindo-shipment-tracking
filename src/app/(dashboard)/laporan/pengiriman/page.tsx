import { queryShipmentReport } from "@/lib/report-service";
import { ShipmentReportClient } from "./ShipmentReportClient";

export const dynamic = "force-dynamic";

export default async function LaporanPengirimanPage() {
  const initialStart = "2026-11-01";
  const initialEnd = "2026-12-31";
  const result = await queryShipmentReport({
    startDate: initialStart,
    endDate: initialEnd,
    moda: "ALL",
  });

  return (
    <ShipmentReportClient
      initialRows={result.ok ? result.rows : []}
      initialStart={initialStart}
      initialEnd={initialEnd}
    />
  );
}
