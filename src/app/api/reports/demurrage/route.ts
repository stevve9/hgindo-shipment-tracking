import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import {
  generateExcelBuffer,
  generatePdfBuffer,
  queryDemurrageReport,
  type DemurrageReportCriteria,
} from "@/lib/report-service";

/**
 * UC-14: Generate Demurrage Risk Report (JSON / PDF / Excel .xlsx)
 */
export async function GET(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const url = new URL(request.url);
  const startDate = url.searchParams.get("start") ?? "";
  const endDate = url.searchParams.get("end") ?? "";
  const risk = (url.searchParams.get("risk") ?? "ALL") as DemurrageReportCriteria["risk"];
  const format = (url.searchParams.get("format") ?? "json").toLowerCase();

  const result = await queryDemurrageReport({ startDate, endDate, risk });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  if (format === "pdf") {
    const buffer = generatePdfBuffer({
      title: "Laporan Demurrage Risk",
      subtitle: `Periode ${startDate} s.d. ${endDate} · Risiko: ${
        risk === "ALL" ? "Semua" : risk
      } · Total: ${result.rows.length} shipment`,
      headers: [
        "ID Shipment",
        "Customer",
        "Status",
        "Free Time",
        "ETA Prediksi",
        "Delay",
        "Skor",
        "Kategori",
        "Sisa Free Time",
      ],
      body: result.rows.map((r) => [
        r.idShipment,
        r.customer,
        r.status,
        `${r.freeTimeDays} hari`,
        r.predictedETA,
        `${r.estimatedDelayDays} hari`,
        r.delayRiskScore.toFixed(2),
        r.riskCategory,
        `${r.remainingFreeTime} hari`,
      ]),
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="laporan-demurrage-risk-${startDate}-${endDate}.pdf"`,
      },
    });
  }

  if (format === "xlsx" || format === "excel") {
    const buffer = generateExcelBuffer({
      sheetName: "Demurrage Risk",
      records: result.rows.map((r) => ({
        "ID Shipment": r.idShipment,
        Customer: r.customer,
        Status: r.status,
        "Free Time (hari)": r.freeTimeDays,
        "ETA Prediksi": r.predictedETA,
        "Delay (hari)": r.estimatedDelayDays,
        "Skor Risiko": r.delayRiskScore,
        Kategori: r.riskCategory,
        "Sisa Free Time (hari)": r.remainingFreeTime,
      })),
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="laporan-demurrage-risk-${startDate}-${endDate}.xlsx"`,
      },
    });
  }

  return NextResponse.json({ data: result.rows });
}
