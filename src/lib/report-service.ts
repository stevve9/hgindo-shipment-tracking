import fs from "fs";
import path from "path";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { listShipmentsWithPredictions } from "@/lib/ai-repository";
import {
  formatShortDate,
  formatShortDateTime,
  formatShortRoute,
} from "@/lib/format";

/**
 * Layanan Laporan Pengiriman (UC-13) & Laporan Demurrage Risk (UC-14).
 * Menyediakan validasi kriteria, penyaringan data, dan generator file
 * PDF (jsPDF + autoTable) serta Excel (.xlsx) di sisi server.
 */

export interface ShipmentReportCriteria {
  startDate: string;
  endDate: string;
  moda: "ALL" | "AIR" | "SEA";
}

export interface DemurrageReportCriteria {
  startDate: string;
  endDate: string;
  risk: "ALL" | "High" | "Medium" | "Low";
}

export interface ShipmentReportRow {
  idShipment: string;
  customer: string;
  nomorAWB: string;
  nomorBL: string;
  moda: string;
  rute: string;
  status: string;
  tanggalBooking: string;
  tanggalBookingIso: string;
}

export interface DemurrageReportRow {
  idShipment: string;
  customer: string;
  status: string;
  freeTimeDays: number;
  predictedETA: string;
  estimatedDelayDays: number;
  delayRiskScore: number;
  riskCategory: "Low" | "Medium" | "High";
  remainingFreeTime: number;
}

export function validateDateRange(
  startDate: string,
  endDate: string
): { ok: true; startMs: number; endMs: number } | { ok: false; error: string } {
  if (!startDate || !endDate) {
    return {
      ok: false,
      error: "Kriteria tanggal tidak valid. Periode awal dan akhir wajib diisi.",
    };
  }

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T23:59:59.999Z`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return {
      ok: false,
      error: "Format tanggal periode tidak valid.",
    };
  }

  if (start.getTime() > end.getTime()) {
    return {
      ok: false,
      error:
        "Kriteria periode tidak valid. Periode awal tidak boleh melebihi periode akhir.",
    };
  }

  return { ok: true, startMs: start.getTime(), endMs: end.getTime() };
}

export async function queryShipmentReport(
  criteria: ShipmentReportCriteria
): Promise<
  { ok: true; rows: ShipmentReportRow[] } | { ok: false; error: string }
> {
  if (!["ALL", "AIR", "SEA"].includes(criteria.moda)) {
    return {
      ok: false,
      error: "Kriteria moda tidak valid. Pilih Semua, AIR, atau SEA.",
    };
  }

  const range = validateDateRange(criteria.startDate, criteria.endDate);
  if (!range.ok) return range;

  const all = await listShipmentsWithPredictions();

  const rows: ShipmentReportRow[] = all
    .filter(({ shipment }) => {
      if (criteria.moda !== "ALL" && shipment.moda !== criteria.moda) {
        return false;
      }
      const bookingMs = new Date(shipment.tanggalBooking).getTime();
      return bookingMs >= range.startMs && bookingMs <= range.endMs;
    })
    .map(({ shipment, customer }) => ({
      idShipment: shipment.idShipment,
      customer: customer?.nama ?? shipment.idCustomer,
      nomorAWB: shipment.nomorAWB || "—",
      nomorBL: shipment.nomorBL || "—",
      moda: shipment.moda,
      rute: formatShortRoute(shipment.portOfLoading, shipment.portOfDischarge),
      status: shipment.statusTerakhir,
      tanggalBooking: formatShortDate(shipment.tanggalBooking),
      tanggalBookingIso: shipment.tanggalBooking,
    }));

  return { ok: true, rows };
}

export async function queryDemurrageReport(
  criteria: DemurrageReportCriteria
): Promise<
  { ok: true; rows: DemurrageReportRow[] } | { ok: false; error: string }
> {
  if (!["ALL", "High", "Medium", "Low"].includes(criteria.risk)) {
    return { ok: false, error: "Kriteria kategori risiko tidak valid." };
  }

  const range = validateDateRange(criteria.startDate, criteria.endDate);
  if (!range.ok) return range;

  const all = await listShipmentsWithPredictions();

  const rows: DemurrageReportRow[] = all
    .filter(({ shipment, prediction, standardETA }) => {
      const refEta = prediction?.predictedETA ?? standardETA;
      const etaMs = new Date(refEta).getTime();
      const bookingMs = new Date(shipment.tanggalBooking).getTime();
      const inPeriod =
        (etaMs >= range.startMs && etaMs <= range.endMs) ||
        (bookingMs >= range.startMs && bookingMs <= range.endMs);
      if (!inPeriod) return false;

      const cat = prediction?.riskCategory ?? "Low";
      if (criteria.risk !== "ALL" && cat !== criteria.risk) {
        return false;
      }
      return true;
    })
    .map(({ shipment, customer, prediction, standardETA }) => ({
      idShipment: shipment.idShipment,
      customer: customer?.nama ?? shipment.idCustomer,
      status: shipment.statusTerakhir,
      freeTimeDays: shipment.freeTimeDays,
      predictedETA: formatShortDate(prediction?.predictedETA ?? standardETA),
      estimatedDelayDays: prediction?.estimatedDelayDays ?? 0,
      delayRiskScore: Number(prediction?.delayRiskScore ?? 0),
      riskCategory: prediction?.riskCategory ?? "Low",
      remainingFreeTime: prediction?.remainingFreeTime ?? shipment.freeTimeDays,
    }))
    .sort((a, b) => {
      if (a.remainingFreeTime !== b.remainingFreeTime) {
        return a.remainingFreeTime - b.remainingFreeTime;
      }
      return b.delayRiskScore - a.delayRiskScore;
    });

  return { ok: true, rows };
}

function loadHgindoIconDataUri(): string | null {
  try {
    const iconPath = path.join(process.cwd(), "public", "hgindo-icon.png");
    if (!fs.existsSync(iconPath)) return null;
    const base64 = fs.readFileSync(iconPath).toString("base64");
    return `data:image/png;base64,${base64}`;
  } catch {
    return null;
  }
}

export function generatePdfBuffer(params: {
  title: string;
  subtitle: string;
  headers: string[];
  body: (string | number)[][];
}): Buffer {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const iconDataUri = loadHgindoIconDataUri();
  const textStartX = iconDataUri ? 28 : 14;

  if (iconDataUri) {
    doc.addImage(iconDataUri, "PNG", 14, 11, 11, 11);
  }

  // Kop resmi PT HGINDO
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(82, 82, 91);
  doc.text("PT HUBUNGAN GLOBAL INDONESIA (HGINDO)", textStartX, 14.5);

  doc.setFontSize(14);
  doc.setTextColor(9, 9, 11);
  doc.text(params.title, textStartX, 20.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);
  doc.text(params.subtitle, textStartX, 25.5);

  // Tanggal cetak di pojok kanan atas
  const printedLabel = `Dicetak: ${formatShortDateTime(new Date())} WIB`;
  doc.setFontSize(8.5);
  doc.text(printedLabel, pageWidth - 14, 14.5, { align: "right" });
  doc.text("HGINDO Shipment Tracking System", pageWidth - 14, 19.5, {
    align: "right",
  });

  // Garis pemisah tipis kop surat
  doc.setDrawColor(212, 212, 216);
  doc.setLineWidth(0.3);
  doc.line(14, 29, pageWidth - 14, 29);

  doc.setTextColor(0);

  autoTable(doc, {
    head: [params.headers],
    body: params.body,
    startY: 33,
    margin: { left: 14, right: 14, bottom: 16 },
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didDrawPage: (data) => {
      const totalPages = doc.getNumberOfPages();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(113, 113, 122);
      doc.text(
        `Halaman ${data.pageNumber} dari ${totalPages}`,
        pageWidth - 14,
        pageHeight - 8,
        { align: "right" }
      );
      doc.text(
        "Dokumen ini dihasilkan otomatis oleh HGINDO Shipment Tracking System",
        14,
        pageHeight - 8
      );
    },
  });

  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}

export function generateExcelBuffer(params: {
  sheetName: string;
  records: Record<string, string | number>[];
}): Buffer {
  const worksheet = XLSX.utils.json_to_sheet(params.records);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, params.sheetName);
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
