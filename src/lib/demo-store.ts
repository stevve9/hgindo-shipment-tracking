import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import type { DemoDatabase } from "@/types/database";

/**
 * Penyimpanan lokal JSON untuk Mode Demo ketika kredensial Supabase belum diisi.
 * Struktur data dibuat 1:1 dengan 9 tabel ERD dan supabase/seed.sql.
 * Akun login disimpan di file terpisah (.data/demo-users.json) agar tetap berada
 * di luar ERD seperti layanan Supabase Auth.
 *
 * Catatan Vercel: Sistem berkas selain /tmp bersifat read-only di serverless Vercel,
 * sehingga saat process.env.VERCEL aktif, folder demo otomatis diarahkan ke os.tmpdir().
 */

export const DEMO_DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "hgindo-demo-data")
    : path.join(process.cwd(), ".data");

const DATA_DIR = DEMO_DATA_DIR;
const DB_FILE = path.join(DATA_DIR, "demo-db.json");
const USERS_FILE = path.join(DATA_DIR, "demo-users.json");

export interface DemoAuthUser {
  email: string;
  passwordHash: string;
  createdAt: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function createInitialSeedDatabase(): DemoDatabase {
  return {
    OverseasAgent: [
      {
        idAgent: "OA-001",
        nameAgent: "Lena Voss",
        namaPerusahaan: "Harbourline Freight GmbH",
        negara: "Jerman",
        email: "lena.voss@harbourline.example",
      },
      {
        idAgent: "OA-002",
        nameAgent: "Marcus Tan",
        namaPerusahaan: "Straits Cargo Partners",
        negara: "Singapura",
        email: "marcus.tan@straitscargo.example",
      },
      {
        idAgent: "OA-003",
        nameAgent: "Elena Ruiz",
        namaPerusahaan: "Pacific Gate Logistics",
        negara: "Amerika Serikat",
        email: "elena.ruiz@pacificgate.example",
      },
      {
        idAgent: "OA-004",
        nameAgent: "Kenji Sato",
        namaPerusahaan: "Nippon Sky & Sea Co.",
        negara: "Jepang",
        email: "kenji.sato@nipponskysea.example",
      },
      {
        idAgent: "OA-005",
        nameAgent: "Liam Walker",
        namaPerusahaan: "Southern Cross Freight",
        negara: "Australia",
        email: "liam.walker@southerncross.example",
      },
    ],
    HGIndoAgent: [
      {
        idAgentHGIndo: "HGA-001",
        namaHGIndo: "Bagas Pratama",
        emailHGIndo: "bagas@hgindo.co.id",
        nomorTelepon: "0812-5550-0141",
      },
      {
        idAgentHGIndo: "HGA-002",
        namaHGIndo: "Dewi Anggraini",
        emailHGIndo: "dewi@hgindo.co.id",
        nomorTelepon: "0813-5550-0272",
      },
      {
        idAgentHGIndo: "HGA-003",
        namaHGIndo: "Rizky Hakim",
        emailHGIndo: "rizky@hgindo.co.id",
        nomorTelepon: "0857-5550-0398",
      },
    ],
    Customer: [
      {
        idCustomer: "CUST-001",
        nama: "PT Sinar Mulia Tekstil",
        email: "ops@sinarmulia.example",
        nomorTelepon: "021-5551-2208",
        alamat: "Jl. Industri Raya No. 14, Tangerang, Banten",
      },
      {
        idCustomer: "CUST-002",
        nama: "CV Karya Bahari",
        email: "admin@karyabahari.example",
        nomorTelepon: "031-5550-7741",
        alamat: "Jl. Perak Barat No. 88, Surabaya, Jawa Timur",
      },
      {
        idCustomer: "CUST-003",
        nama: "PT Tirta Pangan Nusantara",
        email: "logistik@tirtapangan.example",
        nomorTelepon: "021-5558-0932",
        alamat: "Kawasan Industri Cikarang Blok C-9, Bekasi",
      },
      {
        idCustomer: "CUST-004",
        nama: "PT Mega Plastindo",
        email: "finance@megaplastindo.example",
        nomorTelepon: "021-5554-6120",
        alamat: "Jl. Daan Mogot KM 18, Jakarta Barat",
      },
    ],
    EmailTemplate: [
      {
        idTemplate: "TPL-001",
        namaTemplate: "Konfirmasi Booking",
        tahapanStatus: "Booking",
        emailSubject: "[HGINDO] Konfirmasi Booking {{nomor_booking}}",
        emailBody:
          "Yth. {{nama_customer}},\n\nBooking pengiriman Anda dengan nomor {{nomor_booking}} telah kami konfirmasi.\nRute: {{rute}}\nNomor AWB/BL: {{nomor_awb_bl}}\nEstimasi tiba (ETA): {{eta}}\n\nTerima kasih telah mempercayakan pengiriman Anda kepada PT HGINDO.",
      },
      {
        idTemplate: "TPL-002",
        namaTemplate: "Pre-Alert Kargo Diterima",
        tahapanStatus: "Received",
        emailSubject: "[HGINDO] Kargo {{nomor_booking}} Telah Diterima di Gudang",
        emailBody:
          "Yth. {{nama_customer}},\n\nKargo Anda untuk booking {{nomor_booking}} ({{nomor_awb_bl}}) telah diterima di {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}\n\nTim PT HGINDO sedang menyiapkan proses keberangkatan.",
      },
      {
        idTemplate: "TPL-003",
        namaTemplate: "Pre-Alert Keberangkatan",
        tahapanStatus: "Departure",
        emailSubject:
          "[HGINDO] Pre-Alert Departure · {{nomor_booking}} ({{nomor_awb_bl}})",
        emailBody:
          "Yth. {{nama_customer}},\n\nShipment Anda dengan nomor booking {{nomor_booking}} ({{nomor_awb_bl}}) telah berangkat dari {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}\n\nSilakan pantau perkembangan kargo melalui tautan tracking di bawah ini.",
      },
      {
        idTemplate: "TPL-004",
        namaTemplate: "Pre-Alert Transit",
        tahapanStatus: "Transit",
        emailSubject:
          "[HGINDO] Pre-Alert Transit · {{nomor_booking}} di {{lokasi}}",
        emailBody:
          "Yth. {{nama_customer}},\n\nShipment {{nomor_booking}} ({{nomor_awb_bl}}) saat ini sedang berada dalam tahap transit di {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}\n\nKami akan mengabarkan kembali saat kargo tiba di tujuan.",
      },
      {
        idTemplate: "TPL-005",
        namaTemplate: "Pre-Alert Kedatangan (Landing)",
        tahapanStatus: "Landing",
        emailSubject:
          "[HGINDO] Pre-Alert Landing · {{nomor_booking}} Tiba di Tujuan",
        emailBody:
          "Yth. {{nama_customer}},\n\nShipment {{nomor_booking}} ({{nomor_awb_bl}}) telah tiba (Landing) di {{lokasi}}.\nRute: {{rute}}\nETA: {{eta}}\n\nMohon segera lakukan proses pengambilan dokumen dan clearance agar terhindar dari biaya demurrage.",
      },
      {
        idTemplate: "TPL-006",
        namaTemplate: "Peringatan Risiko Demurrage (High-Risk)",
        tahapanStatus: "High-Risk Alert",
        emailSubject:
          "[PENTING · HGINDO] Peringatan Risiko Demurrage · {{nomor_booking}}",
        emailBody:
          "Yth. {{nama_customer}},\n\nPeringatan dini: shipment Anda {{nomor_booking}} ({{nomor_awb_bl}}) pada rute {{rute}} terdeteksi memiliki risiko demurrage tinggi dan mendekati batas akhir free time storage di {{lokasi}}.\nEstimasi ETA: {{eta}}\n\nMohon segera mempercepat proses pengambilan dokumen dan customs clearance agar terhindar dari biaya penumpukan tambahan.",
      },
    ],
    Shipment: [
      {
        idShipment: "SHP-2026-0001",
        idCustomer: "CUST-001",
        idAgentHGIndo: "HGA-001",
        idAgent: "OA-001",
        nomorAWB: null,
        nomorBL: "HLCUJKT261104412",
        moda: "SEA",
        portOfLoading: "Tanjung Priok, Jakarta (IDJKT)",
        portOfDischarge: "Rotterdam (NLRTM)",
        transitLocation: "Singapura (SGSIN)",
        carrierName: "Hapag-Lloyd Indonesia",
        freeTimeDays: 7,
        statusTerakhir: "Transit",
        tanggalBooking: "2026-11-21T03:12:00.000Z",
      },
      {
        idShipment: "SHP-2026-0002",
        idCustomer: "CUST-002",
        idAgentHGIndo: "HGA-002",
        idAgent: "OA-002",
        nomorAWB: null,
        nomorBL: "OCLISUB261100287",
        moda: "SEA",
        portOfLoading: "Tanjung Perak, Surabaya (IDSUB)",
        portOfDischarge: "Singapore (SGSIN)",
        transitLocation: null,
        carrierName: "Oceanic Line Indonesia",
        freeTimeDays: 7,
        statusTerakhir: "Departure",
        tanggalBooking: "2026-11-24T05:00:00.000Z",
      },
      {
        idShipment: "SHP-2026-0003",
        idCustomer: "CUST-003",
        idAgentHGIndo: "HGA-001",
        idAgent: "OA-005",
        nomorAWB: "618-33017204",
        nomorBL: null,
        moda: "AIR",
        portOfLoading: "Soekarno-Hatta, Jakarta (IDCGK)",
        portOfDischarge: "Sydney (AUSYD)",
        transitLocation: "Singapura (SIN)",
        carrierName: "Singapore Airlines Cargo",
        freeTimeDays: 3,
        statusTerakhir: "Landing",
        tanggalBooking: "2026-11-27T02:20:00.000Z",
      },
      {
        idShipment: "SHP-2026-0004",
        idCustomer: "CUST-001",
        idAgentHGIndo: "HGA-003",
        idAgent: null,
        nomorAWB: null,
        nomorBL: null,
        moda: "SEA",
        portOfLoading: "Tanjung Priok, Jakarta (IDJKT)",
        portOfDischarge: "Los Angeles (USLAX)",
        transitLocation: "Hong Kong (HKHKG)",
        carrierName: "Maersk Line",
        freeTimeDays: 10,
        statusTerakhir: "Booking Dibuat",
        tanggalBooking: "2026-12-03T07:45:00.000Z",
      },
      {
        idShipment: "SHP-2026-0005",
        idCustomer: "CUST-004",
        idAgentHGIndo: "HGA-002",
        idAgent: "OA-001",
        nomorAWB: null,
        nomorBL: "MSCUJKT261200891",
        moda: "SEA",
        portOfLoading: "Tanjung Priok, Jakarta (IDJKT)",
        portOfDischarge: "Hamburg (DEHAM)",
        transitLocation: "Singapura (SGSIN)",
        carrierName: "MSC Indonesia",
        freeTimeDays: 5,
        statusTerakhir: "Received",
        tanggalBooking: "2026-12-04T04:10:00.000Z",
      },
      {
        idShipment: "SHP-2026-0006",
        idCustomer: "CUST-002",
        idAgentHGIndo: "HGA-001",
        idAgent: "OA-004",
        nomorAWB: "126-88412093",
        nomorBL: null,
        moda: "AIR",
        portOfLoading: "Soekarno-Hatta, Jakarta (IDCGK)",
        portOfDischarge: "Tokyo Narita (JPNRT)",
        transitLocation: null,
        carrierName: "Garuda Indonesia Cargo",
        freeTimeDays: 4,
        statusTerakhir: "Landing",
        tanggalBooking: "2026-11-30T01:30:00.000Z",
      },
    ],
    ShippingDocument: [
      {
        idDocument: "DOC-0001",
        idShipment: "SHP-2026-0001",
        jenisDokumen: "Bill of Lading",
        namaFile: "BL-HLCUJKT261104412.pdf",
        tanggalUpload: "2026-11-25T07:05:00.000Z",
      },
      {
        idDocument: "DOC-0002",
        idShipment: "SHP-2026-0001",
        jenisDokumen: "Packing List",
        namaFile: "PL-SMT-1124.pdf",
        tanggalUpload: "2026-11-25T07:10:00.000Z",
      },
      {
        idDocument: "DOC-0003",
        idShipment: "SHP-2026-0002",
        jenisDokumen: "Bill of Lading",
        namaFile: "BL-OCLISUB261100287.pdf",
        tanggalUpload: "2026-11-26T04:20:00.000Z",
      },
      {
        idDocument: "DOC-0004",
        idShipment: "SHP-2026-0003",
        jenisDokumen: "Air Waybill",
        namaFile: "AWB-618-33017204.pdf",
        tanggalUpload: "2026-11-28T03:00:00.000Z",
      },
      {
        idDocument: "DOC-0005",
        idShipment: "SHP-2026-0003",
        jenisDokumen: "Commercial Invoice",
        namaFile: "CI-TPN-2611.pdf",
        tanggalUpload: "2026-11-28T03:15:00.000Z",
      },
      {
        idDocument: "DOC-0006",
        idShipment: "SHP-2026-0006",
        jenisDokumen: "Air Waybill",
        namaFile: "AWB-126-88412093.pdf",
        tanggalUpload: "2026-12-01T02:00:00.000Z",
      },
    ],
    TrackingStatusLog: [
      {
        idStatusLog: "LOG-0001",
        idShipment: "SHP-2026-0001",
        tahapanStatus: "Received",
        lokasiAktual: "Gudang CFS Tanjung Priok, Jakarta",
        tanggalWaktuAktual: "2026-11-25T07:05:00.000Z",
        catatan: "Kontainer 40ft diterima lengkap dengan segel.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0002",
        idShipment: "SHP-2026-0001",
        tahapanStatus: "Departure",
        lokasiAktual: "Tanjung Priok, Jakarta (IDJKT)",
        tanggalWaktuAktual: "2026-11-28T00:30:00.000Z",
        catatan: "Kapal MV Express Nusantara berangkat sesuai jadwal.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0003",
        idShipment: "SHP-2026-0001",
        tahapanStatus: "Transit",
        lokasiAktual: "Singapura (SGSIN)",
        tanggalWaktuAktual: "2026-12-02T14:10:00.000Z",
        catatan: "Menunggu sambungan kapal feeder ke Rotterdam.",
        updatedBy: "Dewi Anggraini",
      },
      {
        idStatusLog: "LOG-0004",
        idShipment: "SHP-2026-0002",
        tahapanStatus: "Received",
        lokasiAktual: "Gudang Perak, Surabaya",
        tanggalWaktuAktual: "2026-11-26T04:00:00.000Z",
        catatan: "Kargo diterima dan siap muat.",
        updatedBy: "Dewi Anggraini",
      },
      {
        idStatusLog: "LOG-0005",
        idShipment: "SHP-2026-0002",
        tahapanStatus: "Departure",
        lokasiAktual: "Tanjung Perak, Surabaya (IDSUB)",
        tanggalWaktuAktual: "2026-12-05T02:42:00.000Z",
        catatan: "Kapal berangkat menuju Singapura.",
        updatedBy: "Dewi Anggraini",
      },
      {
        idStatusLog: "LOG-0006",
        idShipment: "SHP-2026-0003",
        tahapanStatus: "Received",
        lokasiAktual: "Terminal Kargo Soetta, Jakarta",
        tanggalWaktuAktual: "2026-11-28T03:30:00.000Z",
        catatan: "Kargo pangan kering lolos pemeriksaan X-ray.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0007",
        idShipment: "SHP-2026-0003",
        tahapanStatus: "Departure",
        lokasiAktual: "Soekarno-Hatta, Jakarta (IDCGK)",
        tanggalWaktuAktual: "2026-11-29T06:00:00.000Z",
        catatan: "Penerbangan SQ-957 lepas landas.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0008",
        idShipment: "SHP-2026-0003",
        tahapanStatus: "Transit",
        lokasiAktual: "Changi Airport, Singapura (SIN)",
        tanggalWaktuAktual: "2026-11-29T10:15:00.000Z",
        catatan: "Transfer kargo ke penerbangan lanjutan SQ-221.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0009",
        idShipment: "SHP-2026-0003",
        tahapanStatus: "Landing",
        lokasiAktual: "Sydney Airport, Australia (AUSYD)",
        tanggalWaktuAktual: "2026-12-05T04:00:00.000Z",
        catatan: "Kargo mendarat dan masuk gudang impor Sydney.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0010",
        idShipment: "SHP-2026-0005",
        tahapanStatus: "Received",
        lokasiAktual: "Gudang Tanjung Priok, Jakarta",
        tanggalWaktuAktual: "2026-12-05T06:15:00.000Z",
        catatan: "Barang diterima, menunggu jadwal stuffing.",
        updatedBy: "Dewi Anggraini",
      },
      {
        idStatusLog: "LOG-0011",
        idShipment: "SHP-2026-0006",
        tahapanStatus: "Received",
        lokasiAktual: "Terminal Kargo Soetta, Jakarta",
        tanggalWaktuAktual: "2026-12-01T02:30:00.000Z",
        catatan: "Diterima di gudang ekspor.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0012",
        idShipment: "SHP-2026-0006",
        tahapanStatus: "Departure",
        lokasiAktual: "Soekarno-Hatta, Jakarta (IDCGK)",
        tanggalWaktuAktual: "2026-12-02T16:40:00.000Z",
        catatan: "Penerbangan GA-884 berangkat.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0013",
        idShipment: "SHP-2026-0006",
        tahapanStatus: "Transit",
        lokasiAktual: "Narita Cargo Hub (JPNRT)",
        tanggalWaktuAktual: "2026-12-03T01:10:00.000Z",
        catatan: "Proses bongkar muat transit.",
        updatedBy: "Bagas Pratama",
      },
      {
        idStatusLog: "LOG-0014",
        idShipment: "SHP-2026-0006",
        tahapanStatus: "Landing",
        lokasiAktual: "Tokyo Narita, Jepang (JPNRT)",
        tanggalWaktuAktual: "2026-12-05T05:20:00.000Z",
        catatan: "Tiba di terminal kargo impor Narita.",
        updatedBy: "Bagas Pratama",
      },
    ],
    EmailLog: [
      {
        idEmailLog: "EML-0001",
        idShipment: "SHP-2026-0001",
        idTemplate: "TPL-004",
        recipientEmail: "ops@sinarmulia.example",
        sentTimestamp: "2026-12-05T02:15:00.000Z",
        deliveryStatus: "Terkirim",
        errorMessage: null,
      },
      {
        idEmailLog: "EML-0002",
        idShipment: "SHP-2026-0002",
        idTemplate: "TPL-003",
        recipientEmail: "admin@karyabahari.example",
        sentTimestamp: "2026-12-04T10:02:00.000Z",
        deliveryStatus: "Gagal Kirim",
        errorMessage:
          "Alamat tujuan sementara tidak dapat dijangkau (SMTP timeout)",
      },
      {
        idEmailLog: "EML-0003",
        idShipment: "SHP-2026-0003",
        idTemplate: "TPL-005",
        recipientEmail: "logistik@tirtapangan.example",
        sentTimestamp: "2026-12-05T04:40:00.000Z",
        deliveryStatus: "Gagal Kirim",
        errorMessage: "Kotak surat penerima penuh (Mailbox full)",
      },
      {
        idEmailLog: "EML-0004",
        idShipment: "SHP-2026-0005",
        idTemplate: "TPL-001",
        recipientEmail: "finance@megaplastindo.example",
        sentTimestamp: "2026-12-04T08:22:00.000Z",
        deliveryStatus: "Terkirim",
        errorMessage: null,
      },
    ],
    AIPrediction: [
      {
        idPrediction: "PRD-0001",
        idShipment: "SHP-2026-0001",
        idStatusLog: "LOG-0003",
        predictedETA: "2026-12-16T08:00:00.000Z",
        estimatedDelayDays: 2,
        delayRiskScore: 58.0,
        riskCategory: "Medium",
        remainingFreeTime: 7,
        lastCalculated: "2026-12-08T02:50:00.000Z",
      },
      {
        idPrediction: "PRD-0002",
        idShipment: "SHP-2026-0002",
        idStatusLog: "LOG-0005",
        predictedETA: "2026-12-12T06:00:00.000Z",
        estimatedDelayDays: 0,
        delayRiskScore: 18.5,
        riskCategory: "Low",
        remainingFreeTime: 7,
        lastCalculated: "2026-12-08T02:50:00.000Z",
      },
      {
        idPrediction: "PRD-0003",
        idShipment: "SHP-2026-0003",
        idStatusLog: "LOG-0009",
        predictedETA: "2026-12-05T04:00:00.000Z",
        estimatedDelayDays: 0,
        delayRiskScore: 91.0,
        riskCategory: "High",
        remainingFreeTime: 0,
        lastCalculated: "2026-12-08T02:50:00.000Z",
      },
      {
        idPrediction: "PRD-0004",
        idShipment: "SHP-2026-0004",
        idStatusLog: null,
        predictedETA: "2026-12-27T10:00:00.000Z",
        estimatedDelayDays: 1,
        delayRiskScore: 24.0,
        riskCategory: "Low",
        remainingFreeTime: 10,
        lastCalculated: "2026-12-08T02:50:00.000Z",
      },
      {
        idPrediction: "PRD-0005",
        idShipment: "SHP-2026-0005",
        idStatusLog: "LOG-0010",
        predictedETA: "2026-12-26T09:00:00.000Z",
        estimatedDelayDays: 2,
        delayRiskScore: 62.5,
        riskCategory: "Medium",
        remainingFreeTime: 5,
        lastCalculated: "2026-12-08T02:50:00.000Z",
      },
      {
        idPrediction: "PRD-0006",
        idShipment: "SHP-2026-0006",
        idStatusLog: "LOG-0014",
        predictedETA: "2026-12-05T05:20:00.000Z",
        estimatedDelayDays: 0,
        delayRiskScore: 84.0,
        riskCategory: "High",
        remainingFreeTime: 1,
        lastCalculated: "2026-12-08T02:50:00.000Z",
      },
    ],
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDemoDb(): DemoDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const seed = createInitialSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }

  const raw = fs.readFileSync(DB_FILE, "utf8");
  return JSON.parse(raw) as DemoDatabase;
}

export function writeDemoDb(db: DemoDatabase): void {
  ensureDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

export function readDemoUsers(): DemoAuthUser[] {
  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) {
    // Akun demo bawaan (kata sandi: hgindo123) sesuai data awal HGIndoAgent
    const defaultUsers: DemoAuthUser[] = [
      {
        email: "bagas@hgindo.co.id",
        passwordHash: hashPassword("hgindo123"),
        createdAt: "2026-12-01T00:00:00.000Z",
      },
      {
        email: "dewi@hgindo.co.id",
        passwordHash: hashPassword("hgindo123"),
        createdAt: "2026-12-01T00:00:00.000Z",
      },
      {
        email: "rizky@hgindo.co.id",
        passwordHash: hashPassword("hgindo123"),
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ];
    fs.writeFileSync(USERS_FILE, JSON.stringify(defaultUsers, null, 2), "utf8");
    return defaultUsers;
  }

  const raw = fs.readFileSync(USERS_FILE, "utf8");
  return JSON.parse(raw) as DemoAuthUser[];
}

export function writeDemoUsers(users: DemoAuthUser[]): void {
  ensureDataDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf8");
}
