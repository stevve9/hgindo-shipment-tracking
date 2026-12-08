import { classifyRiskCategory } from "@/lib/constants";
import type {
  Moda,
  RiskCategory,
  Shipment,
  TrackingStatusLog,
} from "@/types/database";

/**
 * Modul Prediksi AI (Rule-based + Data Sintetis Modular, sesuai Bagian 9.3).
 * Dirancang agar mudah diganti dengan model ML/ONNX terlatih di masa depan
 * tanpa mengubah kontrak input/output atau skema tabel AIPrediction.
 */

export interface PredictionOutput {
  predictedETA: string;
  standardETA: string;
  estimatedDelayDays: number;
  delayRiskScore: number; // 0.00 - 100.00
  riskCategory: RiskCategory;
  remainingFreeTime: number;
  lastCalculated: string;
}

/**
 * Menghitung durasi standar pengiriman (dalam hari) berdasarkan moda dan pelabuhan tujuan.
 * Dipakai sebagai jadwal ETA standar (karena tabel Shipment tidak memiliki kolom estimatedETA).
 */
export function estimateStandardTransitDays(
  moda: Moda,
  portOfDischarge: string,
  hasTransit: boolean
): number {
  const dest = portOfDischarge.toLowerCase();

  if (moda === "AIR") {
    let base = 4;
    if (dest.includes("us") || dest.includes("eu") || dest.includes("nl") || dest.includes("de")) {
      base = 6;
    } else if (dest.includes("au") || dest.includes("jp") || dest.includes("kr")) {
      base = 5;
    } else if (dest.includes("sg") || dest.includes("my")) {
      base = 3;
    }
    return hasTransit ? base + 1 : base;
  }

  // SEA freight
  let base = 18;
  if (dest.includes("nl") || dest.includes("de") || dest.includes("rotterdam") || dest.includes("hamburg")) {
    base = 24;
  } else if (dest.includes("us") || dest.includes("los angeles") || dest.includes("new york")) {
    base = 26;
  } else if (dest.includes("au") || dest.includes("sydney") || dest.includes("jp") || dest.includes("tokyo")) {
    base = 14;
  } else if (dest.includes("sg") || dest.includes("singapore")) {
    base = 8;
  }
  return hasTransit ? base + 2 : base;
}

export function calculateStandardETA(shipment: Shipment): Date {
  const bookingDate = new Date(shipment.tanggalBooking);
  const days = estimateStandardTransitDays(
    shipment.moda,
    shipment.portOfDischarge,
    Boolean(shipment.transitLocation?.trim())
  );
  return new Date(bookingDate.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * Menghitung prediksi ETA, perkiraan keterlambatan, skor risiko (0-100),
 * kategori risiko (Low/Medium/High), dan sisa free time storage.
 *
 * Aturan sisa free time (Bagian 5.3):
 * Dihitung dari freeTimeDays dikurangi jumlah hari sejak status Landing.
 */
export function computeShipmentPrediction(
  shipment: Shipment,
  logs: TrackingStatusLog[],
  now: Date = new Date()
): PredictionOutput {
  const standardEtaDate = calculateStandardETA(shipment);

  // Cari log Landing jika sudah tiba
  const landingLog = logs.find((l) => l.tahapanStatus === "Landing");
  const transitLog = logs.find((l) => l.tahapanStatus === "Transit");

  let remainingFreeTime = shipment.freeTimeDays;
  if (landingLog) {
    const landingDate = new Date(landingLog.tanggalWaktuAktual);
    const diffMs = now.getTime() - landingDate.getTime();
    const daysSinceLanding = Math.max(
      0,
      Math.floor(diffMs / (24 * 60 * 60 * 1000))
    );
    remainingFreeTime = Math.max(0, shipment.freeTimeDays - daysSinceLanding);
  }

  // Hitung estimasi keterlambatan & skor risiko (0 - 100)
  let delayDays = 0;
  let score = shipment.moda === "SEA" ? 22 : 12;

  if (shipment.transitLocation) {
    score += 14;
    delayDays += shipment.moda === "SEA" ? 1 : 0;
  }

  if (shipment.statusTerakhir === "Transit" && transitLog) {
    const hoursInTransit =
      (now.getTime() - new Date(transitLog.tanggalWaktuAktual).getTime()) /
      (60 * 60 * 1000);
    if (hoursInTransit > 48) {
      delayDays += 2;
      score += 24;
    } else {
      delayDays += 1;
      score += 12;
    }
  } else if (shipment.statusTerakhir === "Received") {
    score += 10;
  } else if (shipment.statusTerakhir === "Booking Dibuat") {
    score += 5;
  }

  // Risiko demurrage tinggi bila sisa free time menipis (terutama sesudah Landing)
  if (landingLog) {
    delayDays = 0;
    if (remainingFreeTime === 0) {
      score = Math.max(score, 91);
    } else if (remainingFreeTime === 1) {
      score = Math.max(score, 84);
    } else if (remainingFreeTime === 2) {
      score = Math.max(score, 74);
    } else {
      score = Math.min(score, 35);
    }
  } else if (shipment.freeTimeDays <= 3) {
    score += 15;
  }

  // Normalisasi skor ke rentang 0 - 100 dengan 2 desimal
  const delayRiskScore = Math.round(Math.min(100, Math.max(0, score)) * 100) / 100;
  const riskCategory = classifyRiskCategory(delayRiskScore);

  const predictedDate = landingLog
    ? new Date(landingLog.tanggalWaktuAktual)
    : new Date(standardEtaDate.getTime() + delayDays * 24 * 60 * 60 * 1000);

  return {
    predictedETA: predictedDate.toISOString(),
    standardETA: standardEtaDate.toISOString(),
    estimatedDelayDays: delayDays,
    delayRiskScore,
    riskCategory,
    remainingFreeTime,
    lastCalculated: now.toISOString(),
  };
}
