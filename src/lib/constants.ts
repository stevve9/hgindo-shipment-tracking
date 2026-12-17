import type {
  EmailTemplateStage,
  Moda,
  RiskCategory,
  ShipmentStatus,
  TrackingStage,
} from "@/types/database";

/**
 * Nilai baku dan aturan validasi sesuai Bagian 5.3 Project Brief.
 */

export const MODA_OPTIONS: readonly Moda[] = ["AIR", "SEA"] as const;

export const SHIPMENT_STATUS_OPTIONS: readonly ShipmentStatus[] = [
  "Booking Dibuat",
  "Booking Terkonfirmasi",
  "Received",
  "Departure",
  "Transit",
  "Landing",
] as const;

// Urutan status tracking wajib berurutan dan tidak boleh melompat (UC-08)
export const TRACKING_STAGE_SEQUENCE: readonly TrackingStage[] = [
  "Received",
  "Departure",
  "Transit",
  "Landing",
] as const;

// 6 tahap template email baku (UC-02 & UC-12 High-Risk Alert)
export const EMAIL_TEMPLATE_STAGES: readonly EmailTemplateStage[] = [
  "Booking",
  "Received",
  "Departure",
  "Transit",
  "Landing",
  "High-Risk Alert",
] as const;

// Daftar placeholder yang diizinkan pada template email (UC-02)
export const VALID_EMAIL_PLACEHOLDERS = [
  "{{nama_customer}}",
  "{{nomor_booking}}",
  "{{rute}}",
  "{{eta}}",
  "{{nomor_awb_bl}}",
  "{{lokasi}}",
] as const;

export const DOCUMENT_TYPES = [
  "Bill of Lading",
  "Air Waybill",
  "Commercial Invoice",
  "Packing List",
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
] as const;

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Menentukan tahapan status tracking berikutnya yang sah (UC-08).
 * Mengembalikan null bila shipment sudah berstatus Landing (tidak bisa diperbarui lagi).
 */
export function getNextValidTrackingStage(
  currentStatus: ShipmentStatus
): TrackingStage | null {
  switch (currentStatus) {
    case "Booking Dibuat":
    case "Booking Terkonfirmasi":
      return "Received";
    case "Received":
      return "Departure";
    case "Departure":
      return "Transit";
    case "Transit":
      return "Landing";
    case "Landing":
      return null;
  }
}

/**
 * Menentukan kategori risiko berdasarkan skor 0 - 100 (Bagian 5.3).
 * Low: < 40 | Medium: 40 - 69.99 | High: >= 70
 */
export function classifyRiskCategory(score: number): RiskCategory {
  if (score >= 70) return "High";
  if (score >= 40) return "Medium";
  return "Low";
}

/**
 * Validasi placeholder pada subject & body email template (UC-02).
 * Mengembalikan daftar placeholder yang tidak dikenali (kosong jika semua valid).
 */
export function findInvalidPlaceholders(text: string): string[] {
  const matches = text.match(/\{\{[^}]+\}\}/g) ?? [];
  const allowed = new Set<string>(VALID_EMAIL_PLACEHOLDERS);
  const invalid = new Set<string>();

  for (const token of matches) {
    if (!allowed.has(token)) {
      invalid.add(token);
    }
  }

  return Array.from(invalid);
}

/**
 * Validasi format email sederhana.
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
