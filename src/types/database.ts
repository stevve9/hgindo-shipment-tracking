/**
 * Definisi tipe TypeScript untuk seluruh 9 tabel ERD HGINDO Shipment Tracking System.
 * Nama tabel dan kolom dijaga persis sesuai Bagian 5.1 Project Brief.
 */

export type Moda = "AIR" | "SEA";

export type ShipmentStatus =
  | "Booking Dibuat"
  | "Booking Terkonfirmasi"
  | "Received"
  | "Departure"
  | "Transit"
  | "Landing";

export type TrackingStage = "Received" | "Departure" | "Transit" | "Landing";

export type EmailTemplateStage =
  | "Booking"
  | "Received"
  | "Departure"
  | "Transit"
  | "Landing"
  | "High-Risk Alert";

export type DeliveryStatus = "Terkirim" | "Gagal Kirim";

export type RiskCategory = "Low" | "Medium" | "High";

// 1. Tabel OverseasAgent
export interface OverseasAgent {
  idAgent: string; // PK, format OA-001
  nameAgent: string;
  namaPerusahaan: string;
  negara: string;
  email: string;
}

// 2. Tabel HGIndoAgent
export interface HGIndoAgent {
  idAgentHGIndo: string; // PK, format HGA-001
  namaHGIndo: string;
  emailHGIndo: string;
  nomorTelepon: string;
}

// 3. Tabel Customer
export interface Customer {
  idCustomer: string; // PK, format CUST-001
  nama: string;
  email: string;
  nomorTelepon: string;
  alamat: string;
}

// 4. Tabel Shipment
export interface Shipment {
  idShipment: string; // PK, format SHP-2026-0001
  idCustomer: string; // FK -> Customer.idCustomer
  idAgentHGIndo: string; // FK -> HGIndoAgent.idAgentHGIndo
  idAgent: string | null; // FK -> OverseasAgent.idAgent (NULL sebelum ditugaskan)
  nomorAWB: string | null; // Diisi untuk moda AIR
  nomorBL: string | null; // Diisi untuk moda SEA
  moda: Moda;
  portOfLoading: string;
  portOfDischarge: string;
  transitLocation: string | null;
  carrierName: string;
  freeTimeDays: number;
  statusTerakhir: ShipmentStatus;
  tanggalBooking: string; // ISO datetime string
}

// 5. Tabel ShippingDocument
export interface ShippingDocument {
  idDocument: string; // PK, format DOC-0001
  idShipment: string; // FK -> Shipment.idShipment
  jenisDokumen: string; // Bill of Lading, Air Waybill, Commercial Invoice, Packing List
  namaFile: string; // PDF atau JPG
  tanggalUpload: string; // ISO datetime string
}

// 6. Tabel EmailTemplate
export interface EmailTemplate {
  idTemplate: string; // PK, format TPL-001
  namaTemplate: string;
  tahapanStatus: EmailTemplateStage;
  emailSubject: string;
  emailBody: string;
}

// 7. Tabel EmailLog
export interface EmailLog {
  idEmailLog: string; // PK, format EML-0001
  idShipment: string; // FK -> Shipment.idShipment
  idTemplate: string; // FK -> EmailTemplate.idTemplate
  recipientEmail: string;
  sentTimestamp: string; // ISO datetime string
  deliveryStatus: DeliveryStatus;
  errorMessage: string | null;
}

// 8. Tabel TrackingStatusLog
export interface TrackingStatusLog {
  idStatusLog: string; // PK, format LOG-0001
  idShipment: string; // FK -> Shipment.idShipment
  tahapanStatus: TrackingStage;
  lokasiAktual: string;
  tanggalWaktuAktual: string; // ISO datetime string
  catatan: string | null;
  updatedBy: string; // Nama Agen HGINDO yang memperbarui
}

// 9. Tabel AIPrediction
export interface AIPrediction {
  idPrediction: string; // PK, format PRD-0001
  idShipment: string; // FK -> Shipment.idShipment
  idStatusLog: string | null; // FK -> TrackingStatusLog.idStatusLog
  predictedETA: string; // ISO datetime string
  estimatedDelayDays: number;
  delayRiskScore: number; // 0 sampai 100
  riskCategory: RiskCategory;
  remainingFreeTime: number;
  lastCalculated: string; // ISO datetime string
}

// Struktur penyimpanan lokal untuk Mode Demo (1:1 dengan 9 tabel ERD)
export interface DemoDatabase {
  OverseasAgent: OverseasAgent[];
  HGIndoAgent: HGIndoAgent[];
  Customer: Customer[];
  Shipment: Shipment[];
  ShippingDocument: ShippingDocument[];
  EmailTemplate: EmailTemplate[];
  EmailLog: EmailLog[];
  TrackingStatusLog: TrackingStatusLog[];
  AIPrediction: AIPrediction[];
}
