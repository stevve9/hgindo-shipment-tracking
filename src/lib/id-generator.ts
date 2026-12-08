/**
 * Generator ID otomatis sesuai format baku Bagian 5.3 Project Brief:
 * - OverseasAgent:     OA-001
 * - HGIndoAgent:       HGA-001
 * - Customer:          CUST-001
 * - Shipment:          SHP-2026-0001
 * - ShippingDocument:  DOC-0001
 * - EmailTemplate:     TPL-001
 * - EmailLog:          EML-0001
 * - TrackingStatusLog: LOG-0001
 * - AIPrediction:      PRD-0001
 */

export function nextSequentialId(
  existingIds: string[],
  prefix: string,
  padLength: number
): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`^${escaped}(\\d+)$`);

  let maxNum = 0;
  for (const id of existingIds) {
    const match = id.match(regex);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const nextNum = String(maxNum + 1).padStart(padLength, "0");
  return `${prefix}${nextNum}`;
}

export function generateShipmentId(existingIds: string[], year?: number): string {
  const targetYear = year ?? new Date().getFullYear();
  return nextSequentialId(existingIds, `SHP-${targetYear}-`, 4);
}
