import fs from "fs";
import path from "path";
import { DEMO_DATA_DIR, readDemoDb } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  createTrackingToken,
  verifyTrackingToken,
} from "@/lib/tracking-token";
import type {
  AIPrediction,
  Shipment,
  ShippingDocument,
  TrackingStatusLog,
} from "@/types/database";

/**
 * Layanan baca data untuk Portal Tracking Publik Customer (UC-11, tanpa login).
 * Hanya mengembalikan data shipment yang cocok dengan token HMAC sah atau nomor
 * AWB/BL/Booking yang dicari, tanpa mengekspos data internal lainnya.
 */

const LOCAL_UPLOAD_DIR = path.join(DEMO_DATA_DIR, "uploads");
const SUPABASE_BUCKET = "shipping-documents";

export interface PublicTrackingData {
  shipment: Shipment;
  customerName: string | null;
  statusLogs: TrackingStatusLog[];
  documents: ShippingDocument[];
  latestPrediction: AIPrediction | null;
  signedToken: string;
}

async function fetchPublicTrackingByShipmentId(
  idShipment: string
): Promise<PublicTrackingData | null> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const shipment = db.Shipment.find((s) => s.idShipment === idShipment);
    if (!shipment) return null;

    const statusLogs = db.TrackingStatusLog.filter(
      (l) => l.idShipment === idShipment
    ).sort(
      (a, b) =>
        new Date(b.tanggalWaktuAktual).getTime() -
        new Date(a.tanggalWaktuAktual).getTime()
    );

    const documents = db.ShippingDocument.filter(
      (d) => d.idShipment === idShipment
    ).sort(
      (a, b) =>
        new Date(b.tanggalUpload).getTime() -
        new Date(a.tanggalUpload).getTime()
    );

    const latestPrediction =
      db.AIPrediction.filter((p) => p.idShipment === idShipment).sort(
        (a, b) =>
          new Date(b.lastCalculated).getTime() -
          new Date(a.lastCalculated).getTime()
      )[0] ?? null;

    const customer = db.Customer.find(
      (c) => c.idCustomer === shipment.idCustomer
    );

    return {
      shipment,
      customerName: customer?.nama ?? null,
      statusLogs,
      documents,
      latestPrediction,
      signedToken: createTrackingToken(shipment.idShipment),
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data: shipmentData } = await supabase
    .from("Shipment")
    .select("*")
    .eq("idShipment", idShipment)
    .maybeSingle();

  if (!shipmentData) return null;
  const shipment = shipmentData as Shipment;

  const [cRes, tRes, dRes, pRes] = await Promise.all([
    supabase
      .from("Customer")
      .select("nama")
      .eq("idCustomer", shipment.idCustomer)
      .maybeSingle(),
    supabase
      .from("TrackingStatusLog")
      .select("*")
      .eq("idShipment", idShipment)
      .order("tanggalWaktuAktual", { ascending: false }),
    supabase
      .from("ShippingDocument")
      .select("*")
      .eq("idShipment", idShipment)
      .order("tanggalUpload", { ascending: false }),
    supabase
      .from("AIPrediction")
      .select("*")
      .eq("idShipment", idShipment)
      .order("lastCalculated", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    shipment,
    customerName: (cRes.data as { nama?: string } | null)?.nama ?? null,
    statusLogs: (tRes.data ?? []) as TrackingStatusLog[],
    documents: (dRes.data ?? []) as ShippingDocument[],
    latestPrediction: (pRes.data as AIPrediction | null) ?? null,
    signedToken: createTrackingToken(shipment.idShipment),
  };
}

/**
 * Memverifikasi token bertanda tangan dari tautan email Pre-Alert (/track/[token]).
 */
export async function lookupPublicTrackingByToken(
  token: string
): Promise<PublicTrackingData | null> {
  const idShipment = verifyTrackingToken(token);
  if (!idShipment) return null;
  return fetchPublicTrackingByShipmentId(idShipment);
}

/**
 * Mencari shipment berdasarkan nomor AWB, nomor BL, atau ID Shipment (case-insensitive).
 */
export async function lookupPublicTrackingByQuery(
  rawQuery: string
): Promise<PublicTrackingData | null> {
  const q = rawQuery.trim();
  if (!q) return null;
  const qLower = q.toLowerCase();

  // Jika pengguna menempelkan token bertanda tangan ke kotak pencarian
  const fromToken = verifyTrackingToken(q);
  if (fromToken) {
    return fetchPublicTrackingByShipmentId(fromToken);
  }

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const match = db.Shipment.find(
      (s) =>
        s.idShipment.toLowerCase() === qLower ||
        (s.nomorAWB && s.nomorAWB.toLowerCase() === qLower) ||
        (s.nomorBL && s.nomorBL.toLowerCase() === qLower)
    );
    if (!match) return null;
    return fetchPublicTrackingByShipmentId(match.idShipment);
  }

  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("Shipment")
    .select("idShipment")
    .or(`idShipment.ilike.${q},nomorAWB.ilike.${q},nomorBL.ilike.${q}`)
    .limit(1)
    .maybeSingle();

  if (!data?.idShipment) return null;
  return fetchPublicTrackingByShipmentId(data.idShipment as string);
}

/**
 * Mengambil 1 shipment contoh untuk pratinjau portal saat Agen HGINDO membuka menu Linimasa Tracking.
 */
export async function getDefaultPreviewTracking(): Promise<PublicTrackingData | null> {
  if (!isSupabaseConfigured()) {
    const first = readDemoDb().Shipment[0];
    if (!first) return null;
    return fetchPublicTrackingByShipmentId(first.idShipment);
  }

  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("Shipment")
    .select("idShipment")
    .order("tanggalBooking", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data?.idShipment) return null;
  return fetchPublicTrackingByShipmentId(data.idShipment as string);
}

/**
 * Membaca berkas dokumen untuk Customer setelah memverifikasi bahwa token
 * bertanda tangan cocok dengan idShipment pemilik dokumen tersebut.
 */
export async function readPublicDocumentWithToken(
  idDocument: string,
  token: string
): Promise<{
  doc: ShippingDocument;
  buffer: Buffer;
  contentType: string;
} | null> {
  const idShipment = verifyTrackingToken(token);
  if (!idShipment) return null;

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const doc = db.ShippingDocument.find(
      (d) => d.idDocument === idDocument && d.idShipment === idShipment
    );
    if (!doc) return null;

    const localFilePath = path.join(
      LOCAL_UPLOAD_DIR,
      `${doc.idDocument}-${doc.namaFile}`
    );
    const isPdf = doc.namaFile.toLowerCase().endsWith(".pdf");
    const contentType = isPdf ? "application/pdf" : "image/jpeg";

    if (fs.existsSync(localFilePath)) {
      return { doc, buffer: fs.readFileSync(localFilePath), contentType };
    }

    const summary = `PT HGINDO - Dokumen Pengiriman Publik\nID Dokumen: ${doc.idDocument}\nShipment: ${doc.idShipment}\nJenis: ${doc.jenisDokumen}\nNama File: ${doc.namaFile}\n`;
    return {
      doc,
      buffer: Buffer.from(summary, "utf8"),
      contentType: "text/plain; charset=utf-8",
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("ShippingDocument")
    .select("*")
    .eq("idDocument", idDocument)
    .eq("idShipment", idShipment)
    .maybeSingle();

  if (!data) return null;
  const doc = data as ShippingDocument;

  const storagePath = `${doc.idShipment}/${doc.idDocument}-${doc.namaFile}`;
  const { data: blob, error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .download(storagePath);

  if (error || !blob) {
    const summary = `PT HGINDO - Dokumen Pengiriman Publik\nID Dokumen: ${doc.idDocument}\nShipment: ${doc.idShipment}\nJenis: ${doc.jenisDokumen}\nNama File: ${doc.namaFile}\n`;
    return {
      doc,
      buffer: Buffer.from(summary, "utf8"),
      contentType: "text/plain; charset=utf-8",
    };
  }

  const isPdf = doc.namaFile.toLowerCase().endsWith(".pdf");
  return {
    doc,
    buffer: Buffer.from(await blob.arrayBuffer()),
    contentType: isPdf ? "application/pdf" : "image/jpeg",
  };
}
