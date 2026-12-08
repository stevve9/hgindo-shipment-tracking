import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import {
  generateExcelBuffer,
  generatePdfBuffer,
  queryShipmentReport,
  type ShipmentReportCriteria,
} from "@/lib/report-service";

/**
 * UC-13: Generate Shipment Report (JSON / PDF / Excel .xlsx)
 */
export async function GET(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const url = new URL(request.url);
  const startDate = url.searchParams.get("start") ?? "";
  const endDate = url.searchParams.get("end") ?? "";
  const moda = (url.searchParams.get("moda") ?? "ALL") as ShipmentReportCriteria["moda"];
  const format = (url.searchParams.get("format") ?? "json").toLowerCase();

  const result = await queryShipmentReport({ startDate, endDate, moda });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  if (format === "pdf") {
    const buffer = generatePdfBuffer({
      title: "Laporan Pengiriman",
      subtitle: `Periode ${startDate} s.d. ${endDate} · Moda: ${
        moda === "ALL" ? "Semua" : moda
      } · Total: ${result.rows.length} shipment`,
      headers: [
        "ID Shipment",
        "Customer",
        "AWB",
        "BL",
        "Moda",
        "Rute",
        "Status",
        "Tanggal Booking",
      ],
      body: result.rows.map((r) => [
        r.idShipment,
        r.customer,
        r.nomorAWB,
        r.nomorBL,
        r.moda,
        r.rute,
        r.status,
        r.tanggalBooking,
      ]),
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="laporan-pengiriman-${startDate}-${endDate}.pdf"`,
      },
    });
  }

  if (format === "xlsx" || format === "excel") {
    const buffer = generateExcelBuffer({
      sheetName: "Laporan Pengiriman",
      records: result.rows.map((r) => ({
        "ID Shipment": r.idShipment,
        Customer: r.customer,
        "Nomor AWB": r.nomorAWB,
        "Nomor BL": r.nomorBL,
        Moda: r.moda,
        Rute: r.rute,
        Status: r.status,
        "Tanggal Booking": r.tanggalBooking,
      })),
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="laporan-pengiriman-${startDate}-${endDate}.xlsx"`,
      },
    });
  }

  return NextResponse.json({ data: result.rows });
}
