import type { RiskCategory, ShipmentStatus } from "@/types/database";

/**
 * Utilitas pemformatan tanggal, rute, dan kelas badge sesuai desain UI HGINDO.
 */

const ID_DAYS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const ID_MONTHS_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const ID_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function formatLongIndonesianDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return `${ID_DAYS[d.getDay()]}, ${d.getDate()} ${ID_MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${ID_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${ID_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}, ${hh}.${mm}`;
}

/**
 * Mengambil kode pelabuhan singkat di dalam kurung (mis. "Tanjung Priok (IDJKT)" -> "IDJKT"),
 * atau teks asli jika tidak ada kode dalam kurung.
 */
export function extractPortCode(portLabel: string): string {
  const match = portLabel.match(/\(([A-Z0-9]{3,6})\)/);
  return match ? match[1] : portLabel;
}

export function formatShortRoute(pol: string, pod: string): string {
  return `${extractPortCode(pol)} → ${extractPortCode(pod)}`;
}

export function getShipmentStatusTagClass(status: ShipmentStatus): string {
  switch (status) {
    case "Landing":
    case "Departure":
      return "tag ok";
    case "Transit":
      return "tag wr";
    case "Booking Dibuat":
    case "Booking Terkonfirmasi":
    case "Received":
    default:
      return "tag mu";
  }
}

export function getRiskTagClass(category: RiskCategory): string {
  switch (category) {
    case "High":
      return "tag er";
    case "Medium":
      return "tag wr";
    case "Low":
    default:
      return "tag ok";
  }
}
