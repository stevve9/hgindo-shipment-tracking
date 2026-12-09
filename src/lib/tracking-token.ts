import crypto from "crypto";

/**
 * Utilitas token bertanda tangan (HMAC-SHA256) untuk tautan tracking publik (UC-11).
 * Sesuai Bagian 6: tidak memakai idShipment mentah di URL email dan tidak perlu
 * menambah kolom baru pada ERD.
 */

function getSecret(): string {
  return (
    process.env.TRACKING_TOKEN_SECRET ||
    "hgindo-dev-tracking-secret-ganti-di-produksi-2026"
  );
}

/**
 * Membuat token unik bertanda tangan dari idShipment.
 * Format: <base64url(idShipment)>.<base64url(hmac-sha256)>
 */
export function createTrackingToken(idShipment: string): string {
  const payload = Buffer.from(idShipment, "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

/**
 * Memverifikasi token tracking dari URL.
 * Mengembalikan idShipment asli jika tanda tangan sah, atau null jika tidak valid.
 */
export function verifyTrackingToken(token: string): string | null {
  if (!token || !token.includes(".")) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }

  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = Buffer.from(payload, "base64url").toString("utf8");
    return decoded || null;
  } catch {
    return null;
  }
}

/**
 * Menyusun tautan lengkap portal tracking untuk disisipkan di email Pre-Alert.
 * Otomatis mendeteksi domain produksi Vercel bila NEXT_PUBLIC_APP_URL belum diisi.
 */
export function buildPublicTrackingUrl(idShipment: string): string {
  const rawBase =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    "http://localhost:3000";

  const baseUrl = rawBase.replace(/\/$/, "");
  const token = createTrackingToken(idShipment);
  return `${baseUrl}/track/${token}`;
}
