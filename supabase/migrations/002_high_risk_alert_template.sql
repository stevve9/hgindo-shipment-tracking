-- ============================================================================
-- Migration 002: Tambah tahap template email khusus 'High-Risk Alert' (TPL-006)
-- Jalankan sekali di Supabase SQL Editor agar template peringatan demurrage
-- dapat dikelola terpisah dari template tahap 'Landing'.
-- ============================================================================

ALTER TABLE "EmailTemplate"
  DROP CONSTRAINT IF EXISTS "EmailTemplate_tahapanStatus_check";

ALTER TABLE "EmailTemplate"
  ADD CONSTRAINT "EmailTemplate_tahapanStatus_check"
  CHECK (
    "tahapanStatus" IN (
      'Booking',
      'Received',
      'Departure',
      'Transit',
      'Landing',
      'High-Risk Alert'
    )
  );

INSERT INTO "EmailTemplate" (
  "idTemplate",
  "namaTemplate",
  "tahapanStatus",
  "emailSubject",
  "emailBody"
)
VALUES (
  'TPL-006',
  'Peringatan Risiko Demurrage (High-Risk)',
  'High-Risk Alert',
  '[PENTING · HGINDO] Peringatan Risiko Demurrage · {{nomor_booking}}',
  E'Yth. {{nama_customer}},\n\nPeringatan dini: shipment Anda {{nomor_booking}} ({{nomor_awb_bl}}) pada rute {{rute}} terdeteksi memiliki risiko demurrage tinggi dan mendekati batas akhir free time storage di {{lokasi}}.\nEstimasi ETA: {{eta}}\n\nMohon segera mempercepat proses pengambilan dokumen dan customs clearance agar terhindar dari biaya penumpukan tambahan.'
)
ON CONFLICT ("tahapanStatus") DO NOTHING;
