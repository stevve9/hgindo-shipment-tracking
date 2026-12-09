-- ============================================================================
-- HGINDO Shipment Tracking System
-- Migration 001: Skema 9 Tabel ERD + Relasi + Constraint + RLS + Storage
-- Catatan: Nama tabel dan kolom memakai tanda kutip ganda agar persis sama
-- dengan spesifikasi ERD (PascalCase & camelCase).
-- ============================================================================

-- 1. OverseasAgent (Mitra agen luar negeri, tidak memiliki akses login)
CREATE TABLE IF NOT EXISTS "OverseasAgent" (
  "idAgent"        varchar(15)  PRIMARY KEY,
  "nameAgent"      varchar(100) NOT NULL,
  "namaPerusahaan" varchar(100) NOT NULL,
  "negara"         varchar(50)  NOT NULL,
  "email"          varchar(100) NOT NULL
);

-- 2. HGIndoAgent (Agen internal PT HGINDO, ditautkan ke Supabase Auth via emailHGIndo)
CREATE TABLE IF NOT EXISTS "HGIndoAgent" (
  "idAgentHGIndo" varchar(15)  PRIMARY KEY,
  "namaHGIndo"    varchar(100) NOT NULL,
  "emailHGIndo"   varchar(100) NOT NULL UNIQUE,
  "nomorTelepon"  varchar(20)  NOT NULL
);

-- 3. Customer (Pemilik kargo dan penerima email Pre-Alert)
CREATE TABLE IF NOT EXISTS "Customer" (
  "idCustomer"   varchar(15)  PRIMARY KEY,
  "nama"         varchar(100) NOT NULL,
  "email"        varchar(100) NOT NULL,
  "nomorTelepon" varchar(20)  NOT NULL,
  "alamat"       text         NOT NULL
);

-- 4. Shipment (Data booking dan ringkasan pengiriman kargo AIR / SEA)
CREATE TABLE IF NOT EXISTS "Shipment" (
  "idShipment"      varchar(20)  PRIMARY KEY,
  "idCustomer"      varchar(15)  NOT NULL REFERENCES "Customer"("idCustomer") ON UPDATE CASCADE ON DELETE RESTRICT,
  "idAgentHGIndo"   varchar(15)  NOT NULL REFERENCES "HGIndoAgent"("idAgentHGIndo") ON UPDATE CASCADE ON DELETE RESTRICT,
  "idAgent"         varchar(15)  NULL REFERENCES "OverseasAgent"("idAgent") ON UPDATE CASCADE ON DELETE SET NULL,
  "nomorAWB"        varchar(30)  NULL,
  "nomorBL"         varchar(30)  NULL,
  "moda"            varchar(10)  NOT NULL CHECK ("moda" IN ('AIR', 'SEA')),
  "portOfLoading"   varchar(100) NOT NULL,
  "portOfDischarge" varchar(100) NOT NULL,
  "transitLocation" varchar(100) NULL,
  "carrierName"     varchar(100) NOT NULL,
  "freeTimeDays"    integer      NOT NULL CHECK ("freeTimeDays" >= 0),
  "statusTerakhir"  varchar(30)  NOT NULL CHECK (
    "statusTerakhir" IN (
      'Booking Dibuat',
      'Booking Terkonfirmasi',
      'Received',
      'Departure',
      'Transit',
      'Landing'
    )
  ),
  "tanggalBooking"  timestamptz  NOT NULL DEFAULT now()
);

-- 5. ShippingDocument (Dokumen AWB, BL, Commercial Invoice, Packing List)
CREATE TABLE IF NOT EXISTS "ShippingDocument" (
  "idDocument"    varchar(20)  PRIMARY KEY,
  "idShipment"    varchar(20)  NOT NULL REFERENCES "Shipment"("idShipment") ON UPDATE CASCADE ON DELETE CASCADE,
  "jenisDokumen"  varchar(20)  NOT NULL,
  "namaFile"      varchar(255) NOT NULL,
  "tanggalUpload" timestamptz  NOT NULL DEFAULT now()
);

-- 6. EmailTemplate (Template email per tahapan status)
CREATE TABLE IF NOT EXISTS "EmailTemplate" (
  "idTemplate"    varchar(15)  PRIMARY KEY,
  "namaTemplate"  varchar(100) NOT NULL,
  "tahapanStatus" varchar(20)  NOT NULL UNIQUE CHECK (
    "tahapanStatus" IN ('Booking', 'Received', 'Departure', 'Transit', 'Landing')
  ),
  "emailSubject"  varchar(200) NOT NULL,
  "emailBody"     text         NOT NULL
);

-- 7. EmailLog (Riwayat pengiriman email konfirmasi booking dan Pre-Alert)
CREATE TABLE IF NOT EXISTS "EmailLog" (
  "idEmailLog"     varchar(20)  PRIMARY KEY,
  "idShipment"     varchar(20)  NOT NULL REFERENCES "Shipment"("idShipment") ON UPDATE CASCADE ON DELETE CASCADE,
  "idTemplate"     varchar(15)  NOT NULL REFERENCES "EmailTemplate"("idTemplate") ON UPDATE CASCADE ON DELETE RESTRICT,
  "recipientEmail" varchar(100) NOT NULL,
  "sentTimestamp"  timestamptz  NOT NULL DEFAULT now(),
  "deliveryStatus" varchar(20)  NOT NULL CHECK ("deliveryStatus" IN ('Terkirim', 'Gagal Kirim')),
  "errorMessage"   text         NULL
);

-- 8. TrackingStatusLog (Riwayat perubahan status kargo: Received -> Departure -> Transit -> Landing)
CREATE TABLE IF NOT EXISTS "TrackingStatusLog" (
  "idStatusLog"        varchar(20)  PRIMARY KEY,
  "idShipment"         varchar(20)  NOT NULL REFERENCES "Shipment"("idShipment") ON UPDATE CASCADE ON DELETE CASCADE,
  "tahapanStatus"      varchar(20)  NOT NULL CHECK (
    "tahapanStatus" IN ('Received', 'Departure', 'Transit', 'Landing')
  ),
  "lokasiAktual"       varchar(100) NOT NULL,
  "tanggalWaktuAktual" timestamptz  NOT NULL,
  "catatan"            text         NULL,
  "updatedBy"          varchar(100) NOT NULL
);

-- 9. AIPrediction (Hasil prediksi ETA, delay, skor risiko, dan sisa free time)
CREATE TABLE IF NOT EXISTS "AIPrediction" (
  "idPrediction"       varchar(20)   PRIMARY KEY,
  "idShipment"         varchar(20)   NOT NULL REFERENCES "Shipment"("idShipment") ON UPDATE CASCADE ON DELETE CASCADE,
  "idStatusLog"        varchar(20)   NULL REFERENCES "TrackingStatusLog"("idStatusLog") ON UPDATE CASCADE ON DELETE SET NULL,
  "predictedETA"       timestamptz   NOT NULL,
  "estimatedDelayDays" integer       NOT NULL,
  "delayRiskScore"     numeric(5,2)  NOT NULL CHECK ("delayRiskScore" >= 0 AND "delayRiskScore" <= 100),
  "riskCategory"       varchar(15)   NOT NULL CHECK ("riskCategory" IN ('Low', 'Medium', 'High')),
  "remainingFreeTime"  integer       NOT NULL,
  "lastCalculated"     timestamptz   NOT NULL DEFAULT now()
);

-- ============================================================================
-- Index untuk mempercepat pencarian dan relasi
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_shipment_customer      ON "Shipment" ("idCustomer");
CREATE INDEX IF NOT EXISTS idx_shipment_agent_hgindo  ON "Shipment" ("idAgentHGIndo");
CREATE INDEX IF NOT EXISTS idx_shipment_agent_oversea ON "Shipment" ("idAgent");
CREATE INDEX IF NOT EXISTS idx_shipment_awb           ON "Shipment" ("nomorAWB");
CREATE INDEX IF NOT EXISTS idx_shipment_bl            ON "Shipment" ("nomorBL");
CREATE INDEX IF NOT EXISTS idx_shipment_status        ON "Shipment" ("statusTerakhir");
CREATE INDEX IF NOT EXISTS idx_doc_shipment           ON "ShippingDocument" ("idShipment");
CREATE INDEX IF NOT EXISTS idx_emaillog_shipment      ON "EmailLog" ("idShipment");
CREATE INDEX IF NOT EXISTS idx_emaillog_status        ON "EmailLog" ("deliveryStatus");
CREATE INDEX IF NOT EXISTS idx_statuslog_shipment     ON "TrackingStatusLog" ("idShipment", "tanggalWaktuAktual" DESC);
CREATE INDEX IF NOT EXISTS idx_prediction_shipment    ON "AIPrediction" ("idShipment", "lastCalculated" DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- Hanya Agen HGINDO yang terautentikasi dapat mengelola seluruh tabel.
-- Portal publik Customer (UC-11) diakses lewat API server dengan token bertanda tangan.
-- ============================================================================
ALTER TABLE "OverseasAgent"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HGIndoAgent"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Customer"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Shipment"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShippingDocument"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailTemplate"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailLog"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TrackingStatusLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AIPrediction"      ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'OverseasAgent',
    'HGIndoAgent',
    'Customer',
    'Shipment',
    'ShippingDocument',
    'EmailTemplate',
    'EmailLog',
    'TrackingStatusLog',
    'AIPrediction'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "authenticated_full_access_%s" ON %I;', lower(tbl), tbl);
    EXECUTE format(
      'CREATE POLICY "authenticated_full_access_%s" ON %I FOR ALL TO authenticated USING (true) WITH CHECK (true);',
      lower(tbl),
      tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- Supabase Storage Bucket untuk dokumen pengiriman (UC-04)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shipping-documents',
  'shipping-documents',
  false,
  10485760,
  ARRAY['application/pdf', 'image/jpeg']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "authenticated_shipping_docs_all" ON storage.objects;
CREATE POLICY "authenticated_shipping_docs_all"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'shipping-documents')
  WITH CHECK (bucket_id = 'shipping-documents');

-- ============================================================================
-- Izin eksplisit akses PostgREST API untuk role authenticated & service_role
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
NOTIFY pgrst, 'reload schema';
