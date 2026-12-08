-- ============================================================================
-- HGINDO Shipment Tracking System
-- Seed Data Awal (mengikuti format ID baku Bagian 5.3)
-- OA-001, HGA-001, CUST-001, SHP-2026-0001, DOC-0001, TPL-001, EML-0001,
-- LOG-0001, PRD-0001
-- ============================================================================

-- 1. OverseasAgent
INSERT INTO "OverseasAgent" ("idAgent", "nameAgent", "namaPerusahaan", "negara", "email") VALUES
  ('OA-001', 'Lena Voss',    'Harbourline Freight GmbH', 'Jerman',          'lena.voss@harbourline.example'),
  ('OA-002', 'Marcus Tan',   'Straits Cargo Partners',   'Singapura',       'marcus.tan@straitscargo.example'),
  ('OA-003', 'Elena Ruiz',   'Pacific Gate Logistics',   'Amerika Serikat', 'elena.ruiz@pacificgate.example'),
  ('OA-004', 'Kenji Sato',   'Nippon Sky & Sea Co.',     'Jepang',          'kenji.sato@nipponskysea.example'),
  ('OA-005', 'Liam Walker',  'Southern Cross Freight',   'Australia',       'liam.walker@southerncross.example')
ON CONFLICT ("idAgent") DO NOTHING;

-- 2. HGIndoAgent
INSERT INTO "HGIndoAgent" ("idAgentHGIndo", "namaHGIndo", "emailHGIndo", "nomorTelepon") VALUES
  ('HGA-001', 'Bagas Pratama',  'bagas@hgindo.co.id', '0812-5550-0141'),
  ('HGA-002', 'Dewi Anggraini', 'dewi@hgindo.co.id',  '0813-5550-0272'),
  ('HGA-003', 'Rizky Hakim',    'rizky@hgindo.co.id', '0857-5550-0398')
ON CONFLICT ("idAgentHGIndo") DO NOTHING;

-- 3. Customer
INSERT INTO "Customer" ("idCustomer", "nama", "email", "nomorTelepon", "alamat") VALUES
  ('CUST-001', 'PT Sinar Mulia Tekstil',     'ops@sinarmulia.example',         '021-5551-2208', 'Jl. Industri Raya No. 14, Tangerang, Banten'),
  ('CUST-002', 'CV Karya Bahari',            'admin@karyabahari.example',      '031-5550-7741', 'Jl. Perak Barat No. 88, Surabaya, Jawa Timur'),
  ('CUST-003', 'PT Tirta Pangan Nusantara',  'logistik@tirtapangan.example',   '021-5558-0932', 'Kawasan Industri Cikarang Blok C-9, Bekasi'),
  ('CUST-004', 'PT Mega Plastindo',          'finance@megaplastindo.example',  '021-5554-6120', 'Jl. Daan Mogot KM 18, Jakarta Barat')
ON CONFLICT ("idCustomer") DO NOTHING;

-- 4. EmailTemplate (5 tahap baku sesuai Bagian 5.3 & UC-02)
INSERT INTO "EmailTemplate" ("idTemplate", "namaTemplate", "tahapanStatus", "emailSubject", "emailBody") VALUES
  (
    'TPL-001',
    'Konfirmasi Booking',
    'Booking',
    '[HGINDO] Konfirmasi Booking {{nomor_booking}}',
    E'Yth. {{nama_customer}},\n\nBooking pengiriman Anda dengan nomor {{nomor_booking}} telah kami konfirmasi.\nRute: {{rute}}\nNomor AWB/BL: {{nomor_awb_bl}}\nEstimasi tiba (ETA): {{eta}}\n\nTerima kasih telah mempercayakan pengiriman Anda kepada PT HGINDO.'
  ),
  (
    'TPL-002',
    'Pre-Alert Kargo Diterima',
    'Received',
    '[HGINDO] Kargo {{nomor_booking}} Telah Diterima di Gudang',
    E'Yth. {{nama_customer}},\n\nKargo Anda untuk booking {{nomor_booking}} ({{nomor_awb_bl}}) telah diterima di {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}\n\nTim PT HGINDO sedang menyiapkan proses keberangkatan.'
  ),
  (
    'TPL-003',
    'Pre-Alert Keberangkatan',
    'Departure',
    '[HGINDO] Pre-Alert Departure · {{nomor_booking}} ({{nomor_awb_bl}})',
    E'Yth. {{nama_customer}},\n\nShipment Anda dengan nomor booking {{nomor_booking}} ({{nomor_awb_bl}}) telah berangkat dari {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}\n\nSilakan pantau perkembangan kargo melalui tautan tracking di bawah ini.'
  ),
  (
    'TPL-004',
    'Pre-Alert Transit',
    'Transit',
    '[HGINDO] Pre-Alert Transit · {{nomor_booking}} di {{lokasi}}',
    E'Yth. {{nama_customer}},\n\nShipment {{nomor_booking}} ({{nomor_awb_bl}}) saat ini sedang berada dalam tahap transit di {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}\n\nKami akan mengabarkan kembali saat kargo tiba di tujuan.'
  ),
  (
    'TPL-005',
    'Pre-Alert Kedatangan (Landing)',
    'Landing',
    '[HGINDO] Pre-Alert Landing · {{nomor_booking}} Tiba di Tujuan',
    E'Yth. {{nama_customer}},\n\nShipment {{nomor_booking}} ({{nomor_awb_bl}}) telah tiba (Landing) di {{lokasi}}.\nRute: {{rute}}\nETA: {{eta}}\n\nMohon segera lakukan proses pengambilan dokumen dan clearance agar terhindar dari biaya demurrage.'
  )
ON CONFLICT ("idTemplate") DO NOTHING;

-- 5. Shipment
INSERT INTO "Shipment" (
  "idShipment", "idCustomer", "idAgentHGIndo", "idAgent",
  "nomorAWB", "nomorBL", "moda",
  "portOfLoading", "portOfDischarge", "transitLocation",
  "carrierName", "freeTimeDays", "statusTerakhir", "tanggalBooking"
) VALUES
  (
    'SHP-2026-0001', 'CUST-001', 'HGA-001', 'OA-001',
    NULL, 'HLCUJKT261104412', 'SEA',
    'Tanjung Priok, Jakarta (IDJKT)', 'Rotterdam (NLRTM)', 'Singapura (SGSIN)',
    'Hapag-Lloyd Indonesia', 7, 'Transit', '2026-11-21T03:12:00Z'
  ),
  (
    'SHP-2026-0002', 'CUST-002', 'HGA-002', 'OA-002',
    NULL, 'OCLISUB261100287', 'SEA',
    'Tanjung Perak, Surabaya (IDSUB)', 'Singapore (SGSIN)', NULL,
    'Oceanic Line Indonesia', 7, 'Departure', '2026-11-24T05:00:00Z'
  ),
  (
    'SHP-2026-0003', 'CUST-003', 'HGA-001', 'OA-005',
    '618-33017204', NULL, 'AIR',
    'Soekarno-Hatta, Jakarta (IDCGK)', 'Sydney (AUSYD)', 'Singapura (SIN)',
    'Singapore Airlines Cargo', 3, 'Landing', '2026-11-27T02:20:00Z'
  ),
  (
    'SHP-2026-0004', 'CUST-001', 'HGA-003', NULL,
    NULL, NULL, 'SEA',
    'Tanjung Priok, Jakarta (IDJKT)', 'Los Angeles (USLAX)', 'Hong Kong (HKHKG)',
    'Maersk Line', 10, 'Booking Dibuat', '2026-12-03T07:45:00Z'
  ),
  (
    'SHP-2026-0005', 'CUST-004', 'HGA-002', 'OA-001',
    NULL, 'MSCUJKT261200891', 'SEA',
    'Tanjung Priok, Jakarta (IDJKT)', 'Hamburg (DEHAM)', 'Singapura (SGSIN)',
    'MSC Indonesia', 5, 'Received', '2026-12-04T04:10:00Z'
  ),
  (
    'SHP-2026-0006', 'CUST-002', 'HGA-001', 'OA-004',
    '126-88412093', NULL, 'AIR',
    'Soekarno-Hatta, Jakarta (IDCGK)', 'Tokyo Narita (JPNRT)', NULL,
    'Garuda Indonesia Cargo', 4, 'Landing', '2026-11-30T01:30:00Z'
  )
ON CONFLICT ("idShipment") DO NOTHING;

-- 6. ShippingDocument
INSERT INTO "ShippingDocument" ("idDocument", "idShipment", "jenisDokumen", "namaFile", "tanggalUpload") VALUES
  ('DOC-0001', 'SHP-2026-0001', 'Bill of Lading',     'BL-HLCUJKT261104412.pdf', '2026-11-25T07:05:00Z'),
  ('DOC-0002', 'SHP-2026-0001', 'Packing List',       'PL-SMT-1124.pdf',         '2026-11-25T07:10:00Z'),
  ('DOC-0003', 'SHP-2026-0002', 'Bill of Lading',     'BL-OCLISUB261100287.pdf', '2026-11-26T04:20:00Z'),
  ('DOC-0004', 'SHP-2026-0003', 'Air Waybill',        'AWB-618-33017204.pdf',    '2026-11-28T03:00:00Z'),
  ('DOC-0005', 'SHP-2026-0003', 'Commercial Invoice', 'CI-TPN-2611.pdf',         '2026-11-28T03:15:00Z'),
  ('DOC-0006', 'SHP-2026-0006', 'Air Waybill',        'AWB-126-88412093.pdf',    '2026-12-01T02:00:00Z')
ON CONFLICT ("idDocument") DO NOTHING;

-- 7. TrackingStatusLog
INSERT INTO "TrackingStatusLog" (
  "idStatusLog", "idShipment", "tahapanStatus", "lokasiAktual", "tanggalWaktuAktual", "catatan", "updatedBy"
) VALUES
  -- SHP-2026-0001 (Received -> Departure -> Transit)
  ('LOG-0001', 'SHP-2026-0001', 'Received',  'Gudang CFS Tanjung Priok, Jakarta', '2026-11-25T07:05:00Z', 'Kontainer 40ft diterima lengkap dengan segel.', 'Bagas Pratama'),
  ('LOG-0002', 'SHP-2026-0001', 'Departure', 'Tanjung Priok, Jakarta (IDJKT)',    '2026-11-28T00:30:00Z', 'Kapal MV Express Nusantara berangkat sesuai jadwal.', 'Bagas Pratama'),
  ('LOG-0003', 'SHP-2026-0001', 'Transit',   'Singapura (SGSIN)',                 '2026-12-02T14:10:00Z', 'Menunggu sambungan kapal feeder ke Rotterdam.', 'Dewi Anggraini'),

  -- SHP-2026-0002 (Received -> Departure)
  ('LOG-0004', 'SHP-2026-0002', 'Received',  'Gudang Perak, Surabaya',            '2026-11-26T04:00:00Z', 'Kargo diterima dan siap muat.', 'Dewi Anggraini'),
  ('LOG-0005', 'SHP-2026-0002', 'Departure', 'Tanjung Perak, Surabaya (IDSUB)',   '2026-12-05T02:42:00Z', 'Kapal berangkat menuju Singapura.', 'Dewi Anggraini'),

  -- SHP-2026-0003 (Received -> Departure -> Transit -> Landing)
  ('LOG-0006', 'SHP-2026-0003', 'Received',  'Terminal Kargo Soetta, Jakarta',    '2026-11-28T03:30:00Z', 'Kargo pangan kering lolos pemeriksaan X-ray.', 'Bagas Pratama'),
  ('LOG-0007', 'SHP-2026-0003', 'Departure', 'Soekarno-Hatta, Jakarta (IDCGK)',   '2026-11-29T06:00:00Z', 'Penerbangan SQ-957 lepas landas.', 'Bagas Pratama'),
  ('LOG-0008', 'SHP-2026-0003', 'Transit',   'Changi Airport, Singapura (SIN)',   '2026-11-29T10:15:00Z', 'Transfer kargo ke penerbangan lanjutan SQ-221.', 'Bagas Pratama'),
  ('LOG-0009', 'SHP-2026-0003', 'Landing',   'Sydney Airport, Australia (AUSYD)', '2026-12-05T04:00:00Z', 'Kargo mendarat dan masuk gudang impor Sydney.', 'Bagas Pratama'),

  -- SHP-2026-0005 (Received)
  ('LOG-0010', 'SHP-2026-0005', 'Received',  'Gudang Tanjung Priok, Jakarta',     '2026-12-05T06:15:00Z', 'Barang diterima, menunggu jadwal stuffing.', 'Dewi Anggraini'),

  -- SHP-2026-0006 (Received -> Departure -> Transit -> Landing)
  ('LOG-0011', 'SHP-2026-0006', 'Received',  'Terminal Kargo Soetta, Jakarta',    '2026-12-01T02:30:00Z', 'Diterima di gudang ekspor.', 'Bagas Pratama'),
  ('LOG-0012', 'SHP-2026-0006', 'Departure', 'Soekarno-Hatta, Jakarta (IDCGK)',   '2026-12-02T16:40:00Z', 'Penerbangan GA-884 berangkat.', 'Bagas Pratama'),
  ('LOG-0013', 'SHP-2026-0006', 'Transit',   'Narita Cargo Hub (JPNRT)',          '2026-12-03T01:10:00Z', 'Proses bongkar muat transit.', 'Bagas Pratama'),
  ('LOG-0014', 'SHP-2026-0006', 'Landing',   'Tokyo Narita, Jepang (JPNRT)',      '2026-12-05T05:20:00Z', 'Tiba di terminal kargo impor Narita.', 'Bagas Pratama')
ON CONFLICT ("idStatusLog") DO NOTHING;

-- 8. EmailLog
INSERT INTO "EmailLog" (
  "idEmailLog", "idShipment", "idTemplate", "recipientEmail", "sentTimestamp", "deliveryStatus", "errorMessage"
) VALUES
  ('EML-0001', 'SHP-2026-0001', 'TPL-004', 'ops@sinarmulia.example',        '2026-12-05T02:15:00Z', 'Terkirim',    NULL),
  ('EML-0002', 'SHP-2026-0002', 'TPL-003', 'admin@karyabahari.example',     '2026-12-04T10:02:00Z', 'Gagal Kirim', 'Alamat tujuan sementara tidak dapat dijangkau (SMTP timeout)'),
  ('EML-0003', 'SHP-2026-0003', 'TPL-005', 'logistik@tirtapangan.example',  '2026-12-05T04:40:00Z', 'Gagal Kirim', 'Kotak surat penerima penuh (Mailbox full)'),
  ('EML-0004', 'SHP-2026-0005', 'TPL-001', 'finance@megaplastindo.example', '2026-12-04T08:22:00Z', 'Terkirim',    NULL)
ON CONFLICT ("idEmailLog") DO NOTHING;

-- 9. AIPrediction (delayRiskScore 0-100: Low <40, Medium 40-69.99, High >=70)
INSERT INTO "AIPrediction" (
  "idPrediction", "idShipment", "idStatusLog",
  "predictedETA", "estimatedDelayDays", "delayRiskScore", "riskCategory",
  "remainingFreeTime", "lastCalculated"
) VALUES
  ('PRD-0001', 'SHP-2026-0001', 'LOG-0003', '2026-12-16T08:00:00Z', 2, 58.00, 'Medium', 7, '2026-12-08T02:50:00Z'),
  ('PRD-0002', 'SHP-2026-0002', 'LOG-0005', '2026-12-12T06:00:00Z', 0, 18.50, 'Low',    7, '2026-12-08T02:50:00Z'),
  ('PRD-0003', 'SHP-2026-0003', 'LOG-0009', '2026-12-05T04:00:00Z', 0, 91.00, 'High',   0, '2026-12-08T02:50:00Z'),
  ('PRD-0004', 'SHP-2026-0004', NULL,       '2026-12-27T10:00:00Z', 1, 24.00, 'Low',   10, '2026-12-08T02:50:00Z'),
  ('PRD-0005', 'SHP-2026-0005', 'LOG-0010', '2026-12-26T09:00:00Z', 2, 62.50, 'Medium', 5, '2026-12-08T02:50:00Z'),
  ('PRD-0006', 'SHP-2026-0006', 'LOG-0014', '2026-12-05T05:20:00Z', 0, 84.00, 'High',   1, '2026-12-08T02:50:00Z')
ON CONFLICT ("idPrediction") DO NOTHING;
