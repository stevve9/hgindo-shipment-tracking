import fs from "fs";
import path from "path";
import { computeShipmentPrediction } from "@/lib/ai-engine";
import { DEMO_DATA_DIR, readDemoDb, writeDemoDb } from "@/lib/demo-store";
import { generateShipmentId, nextSequentialId } from "@/lib/id-generator";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AIPrediction,
  Customer,
  DeliveryStatus,
  EmailLog,
  EmailTemplate,
  EmailTemplateStage,
  HGIndoAgent,
  Moda,
  OverseasAgent,
  Shipment,
  ShipmentStatus,
  ShippingDocument,
  TrackingStatusLog,
} from "@/types/database";

/**
 * Repository khusus Modul Booking, Dokumen, Penugasan Agen, dan Konfirmasi Booking
 * (UC-03, UC-04, UC-05, UC-07). Mendukung Supabase Postgres + Storage dan Mode Demo Lokal.
 */

const LOCAL_UPLOAD_DIR = path.join(DEMO_DATA_DIR, "uploads");
const SUPABASE_BUCKET = "shipping-documents";

export interface ShipmentListItem {
  shipment: Shipment;
  customer: Customer | null;
  agentHGIndo: HGIndoAgent | null;
  overseasAgent: OverseasAgent | null;
  latestPrediction: AIPrediction | null;
}

export interface ShipmentDetailData {
  shipment: Shipment;
  customer: Customer | null;
  agentHGIndo: HGIndoAgent | null;
  overseasAgent: OverseasAgent | null;
  documents: ShippingDocument[];
  statusLogs: TrackingStatusLog[];
  emailLogs: EmailLog[];
  latestPrediction: AIPrediction | null;
  bookingTemplate: EmailTemplate | null;
}

export async function listShipmentsWithRelations(): Promise<ShipmentListItem[]> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const customerMap = new Map(db.Customer.map((c) => [c.idCustomer, c]));
    const hgMap = new Map(db.HGIndoAgent.map((a) => [a.idAgentHGIndo, a]));
    const oaMap = new Map(db.OverseasAgent.map((a) => [a.idAgent, a]));

    const latestPredMap = new Map<string, AIPrediction>();
    [...db.AIPrediction]
      .sort(
        (a, b) =>
          new Date(b.lastCalculated).getTime() -
          new Date(a.lastCalculated).getTime()
      )
      .forEach((p) => {
        if (!latestPredMap.has(p.idShipment)) {
          latestPredMap.set(p.idShipment, p);
        }
      });

    return [...db.Shipment]
      .sort(
        (a, b) =>
          new Date(b.tanggalBooking).getTime() -
          new Date(a.tanggalBooking).getTime()
      )
      .map((shipment) => ({
        shipment,
        customer: customerMap.get(shipment.idCustomer) ?? null,
        agentHGIndo: hgMap.get(shipment.idAgentHGIndo) ?? null,
        overseasAgent: shipment.idAgent
          ? oaMap.get(shipment.idAgent) ?? null
          : null,
        latestPrediction: latestPredMap.get(shipment.idShipment) ?? null,
      }));
  }

  const supabase = await createSupabaseServerClient();
  const [sRes, cRes, hRes, oRes, pRes] = await Promise.all([
    supabase
      .from("Shipment")
      .select("*")
      .order("tanggalBooking", { ascending: false }),
    supabase.from("Customer").select("*"),
    supabase.from("HGIndoAgent").select("*"),
    supabase.from("OverseasAgent").select("*"),
    supabase
      .from("AIPrediction")
      .select("*")
      .order("lastCalculated", { ascending: false }),
  ]);

  if (sRes.error) throw new Error(sRes.error.message);

  const shipments = (sRes.data ?? []) as Shipment[];
  const customerMap = new Map(
    ((cRes.data ?? []) as Customer[]).map((c) => [c.idCustomer, c])
  );
  const hgMap = new Map(
    ((hRes.data ?? []) as HGIndoAgent[]).map((a) => [a.idAgentHGIndo, a])
  );
  const oaMap = new Map(
    ((oRes.data ?? []) as OverseasAgent[]).map((a) => [a.idAgent, a])
  );

  const latestPredMap = new Map<string, AIPrediction>();
  for (const p of (pRes.data ?? []) as AIPrediction[]) {
    if (!latestPredMap.has(p.idShipment)) {
      latestPredMap.set(p.idShipment, p);
    }
  }

  return shipments.map((shipment) => ({
    shipment,
    customer: customerMap.get(shipment.idCustomer) ?? null,
    agentHGIndo: hgMap.get(shipment.idAgentHGIndo) ?? null,
    overseasAgent: shipment.idAgent
      ? oaMap.get(shipment.idAgent) ?? null
      : null,
    latestPrediction: latestPredMap.get(shipment.idShipment) ?? null,
  }));
}

export async function getShipmentDetail(
  idShipment: string
): Promise<ShipmentDetailData | null> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const shipment = db.Shipment.find((s) => s.idShipment === idShipment);
    if (!shipment) return null;

    const customer =
      db.Customer.find((c) => c.idCustomer === shipment.idCustomer) ?? null;
    const agentHGIndo =
      db.HGIndoAgent.find((a) => a.idAgentHGIndo === shipment.idAgentHGIndo) ??
      null;
    const overseasAgent = shipment.idAgent
      ? db.OverseasAgent.find((a) => a.idAgent === shipment.idAgent) ?? null
      : null;

    const documents = db.ShippingDocument.filter(
      (d) => d.idShipment === idShipment
    ).sort(
      (a, b) =>
        new Date(b.tanggalUpload).getTime() -
        new Date(a.tanggalUpload).getTime()
    );

    const statusLogs = db.TrackingStatusLog.filter(
      (l) => l.idShipment === idShipment
    ).sort(
      (a, b) =>
        new Date(b.tanggalWaktuAktual).getTime() -
        new Date(a.tanggalWaktuAktual).getTime()
    );

    const emailLogs = db.EmailLog.filter(
      (e) => e.idShipment === idShipment
    ).sort(
      (a, b) =>
        new Date(b.sentTimestamp).getTime() -
        new Date(a.sentTimestamp).getTime()
    );

    const latestPrediction =
      db.AIPrediction.filter((p) => p.idShipment === idShipment).sort(
        (a, b) =>
          new Date(b.lastCalculated).getTime() -
          new Date(a.lastCalculated).getTime()
      )[0] ?? null;

    const bookingTemplate =
      db.EmailTemplate.find((t) => t.tahapanStatus === "Booking") ?? null;

    return {
      shipment,
      customer,
      agentHGIndo,
      overseasAgent,
      documents,
      statusLogs,
      emailLogs,
      latestPrediction,
      bookingTemplate,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: shipmentData, error } = await supabase
    .from("Shipment")
    .select("*")
    .eq("idShipment", idShipment)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!shipmentData) return null;

  const shipment = shipmentData as Shipment;

  const [cRes, hRes, oRes, dRes, tRes, eRes, pRes, tplRes] = await Promise.all([
    supabase
      .from("Customer")
      .select("*")
      .eq("idCustomer", shipment.idCustomer)
      .maybeSingle(),
    supabase
      .from("HGIndoAgent")
      .select("*")
      .eq("idAgentHGIndo", shipment.idAgentHGIndo)
      .maybeSingle(),
    shipment.idAgent
      ? supabase
          .from("OverseasAgent")
          .select("*")
          .eq("idAgent", shipment.idAgent)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("ShippingDocument")
      .select("*")
      .eq("idShipment", idShipment)
      .order("tanggalUpload", { ascending: false }),
    supabase
      .from("TrackingStatusLog")
      .select("*")
      .eq("idShipment", idShipment)
      .order("tanggalWaktuAktual", { ascending: false }),
    supabase
      .from("EmailLog")
      .select("*")
      .eq("idShipment", idShipment)
      .order("sentTimestamp", { ascending: false }),
    supabase
      .from("AIPrediction")
      .select("*")
      .eq("idShipment", idShipment)
      .order("lastCalculated", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("EmailTemplate")
      .select("*")
      .eq("tahapanStatus", "Booking")
      .maybeSingle(),
  ]);

  return {
    shipment,
    customer: (cRes.data as Customer | null) ?? null,
    agentHGIndo: (hRes.data as HGIndoAgent | null) ?? null,
    overseasAgent: (oRes.data as OverseasAgent | null) ?? null,
    documents: (dRes.data ?? []) as ShippingDocument[],
    statusLogs: (tRes.data ?? []) as TrackingStatusLog[],
    emailLogs: (eRes.data ?? []) as EmailLog[],
    latestPrediction: (pRes.data as AIPrediction | null) ?? null,
    bookingTemplate: (tplRes.data as EmailTemplate | null) ?? null,
  };
}

// ============================================================================
// UC-03: CREATE SHIPMENT BOOKING
// ============================================================================

export async function createShipmentBooking(input: {
  idCustomer: string;
  idAgentHGIndo: string;
  idAgent: string;
  nomorAWB: string | null;
  nomorBL: string | null;
  moda: Moda;
  portOfLoading: string;
  portOfDischarge: string;
  transitLocation: string | null;
  carrierName: string;
  freeTimeDays: number;
}): Promise<{ shipment: Shipment; prediction: AIPrediction }> {
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const idShipment = generateShipmentId(db.Shipment.map((s) => s.idShipment));

    const shipment: Shipment = {
      idShipment,
      idCustomer: input.idCustomer,
      idAgentHGIndo: input.idAgentHGIndo,
      idAgent: input.idAgent,
      nomorAWB: input.nomorAWB,
      nomorBL: input.nomorBL,
      moda: input.moda,
      portOfLoading: input.portOfLoading,
      portOfDischarge: input.portOfDischarge,
      transitLocation: input.transitLocation,
      carrierName: input.carrierName,
      freeTimeDays: input.freeTimeDays,
      statusTerakhir: "Booking Terkonfirmasi",
      tanggalBooking: nowIso,
    };

    const computed = computeShipmentPrediction(shipment, []);
    const idPrediction = nextSequentialId(
      db.AIPrediction.map((p) => p.idPrediction),
      "PRD-",
      4
    );

    const prediction: AIPrediction = {
      idPrediction,
      idShipment,
      idStatusLog: null,
      predictedETA: computed.predictedETA,
      estimatedDelayDays: computed.estimatedDelayDays,
      delayRiskScore: computed.delayRiskScore,
      riskCategory: computed.riskCategory,
      remainingFreeTime: computed.remainingFreeTime,
      lastCalculated: computed.lastCalculated,
    };

    db.Shipment.push(shipment);
    db.AIPrediction.push(prediction);
    writeDemoDb(db);
    return { shipment, prediction };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existingShipments } = await supabase
    .from("Shipment")
    .select("idShipment");

  const idShipment = generateShipmentId(
    (existingShipments ?? []).map((r: { idShipment: string }) => r.idShipment)
  );

  const shipment: Shipment = {
    idShipment,
    idCustomer: input.idCustomer,
    idAgentHGIndo: input.idAgentHGIndo,
    idAgent: input.idAgent,
    nomorAWB: input.nomorAWB,
    nomorBL: input.nomorBL,
    moda: input.moda,
    portOfLoading: input.portOfLoading,
    portOfDischarge: input.portOfDischarge,
    transitLocation: input.transitLocation,
    carrierName: input.carrierName,
    freeTimeDays: input.freeTimeDays,
    statusTerakhir: "Booking Terkonfirmasi",
    tanggalBooking: nowIso,
  };

  const { data: insertedShipment, error: sErr } = await supabase
    .from("Shipment")
    .insert(shipment)
    .select("*")
    .single();

  if (sErr || !insertedShipment) {
    throw new Error(sErr?.message || "Gagal menyimpan booking shipment.");
  }

  const computed = computeShipmentPrediction(insertedShipment as Shipment, []);
  const { data: existingPreds } = await supabase
    .from("AIPrediction")
    .select("idPrediction");
  const idPrediction = nextSequentialId(
    (existingPreds ?? []).map((r: { idPrediction: string }) => r.idPrediction),
    "PRD-",
    4
  );

  const prediction: AIPrediction = {
    idPrediction,
    idShipment,
    idStatusLog: null,
    predictedETA: computed.predictedETA,
    estimatedDelayDays: computed.estimatedDelayDays,
    delayRiskScore: computed.delayRiskScore,
    riskCategory: computed.riskCategory,
    remainingFreeTime: computed.remainingFreeTime,
    lastCalculated: computed.lastCalculated,
  };

  await supabase.from("AIPrediction").insert(prediction);

  return { shipment: insertedShipment as Shipment, prediction };
}

// ============================================================================
// UC-04: UPLOAD SHIPPING DOCUMENTS
// ============================================================================

export async function saveShippingDocument(input: {
  idShipment: string;
  jenisDokumen: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  nomorAWB?: string | null;
  nomorBL?: string | null;
}): Promise<{ document: ShippingDocument; shipment: Shipment }> {
  const safeFileName = input.fileName.replace(/[^\w.\-() ]+/g, "_");
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const shipmentIdx = db.Shipment.findIndex(
      (s) => s.idShipment === input.idShipment
    );
    if (shipmentIdx === -1) {
      throw new Error("Data shipment tidak ditemukan.");
    }

    const idDocument = nextSequentialId(
      db.ShippingDocument.map((d) => d.idDocument),
      "DOC-",
      4
    );

    // Simpan berkas ke direktori lokal .data/uploads
    if (!fs.existsSync(LOCAL_UPLOAD_DIR)) {
      fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
    }
    const localFilePath = path.join(
      LOCAL_UPLOAD_DIR,
      `${idDocument}-${safeFileName}`
    );
    fs.writeFileSync(localFilePath, input.buffer);

    const doc: ShippingDocument = {
      idDocument,
      idShipment: input.idShipment,
      jenisDokumen: input.jenisDokumen,
      namaFile: safeFileName,
      tanggalUpload: nowIso,
    };
    db.ShippingDocument.push(doc);

    // Perbarui nomor AWB / BL jika disertakan saat unggah (UC-04)
    const updatedShipment = { ...db.Shipment[shipmentIdx] };
    if (input.nomorAWB && input.nomorAWB.trim()) {
      updatedShipment.nomorAWB = input.nomorAWB.trim();
    }
    if (input.nomorBL && input.nomorBL.trim()) {
      updatedShipment.nomorBL = input.nomorBL.trim();
    }
    db.Shipment[shipmentIdx] = updatedShipment;

    writeDemoDb(db);
    return { document: doc, shipment: updatedShipment };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existingShipment } = await supabase
    .from("Shipment")
    .select("*")
    .eq("idShipment", input.idShipment)
    .maybeSingle();

  if (!existingShipment) {
    throw new Error("Data shipment tidak ditemukan.");
  }

  const { data: docRows } = await supabase
    .from("ShippingDocument")
    .select("idDocument");
  const idDocument = nextSequentialId(
    (docRows ?? []).map((r: { idDocument: string }) => r.idDocument),
    "DOC-",
    4
  );

  // Unggah file ke Supabase Storage bucket shipping-documents
  const storagePath = `${input.idShipment}/${idDocument}-${safeFileName}`;
  const { error: uploadErr } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(storagePath, input.buffer, {
      contentType: input.mimeType,
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Gagal mengunggah berkas ke storage: ${uploadErr.message}`);
  }

  const doc: ShippingDocument = {
    idDocument,
    idShipment: input.idShipment,
    jenisDokumen: input.jenisDokumen,
    namaFile: safeFileName,
    tanggalUpload: nowIso,
  };

  const { error: insertErr } = await supabase
    .from("ShippingDocument")
    .insert(doc);
  if (insertErr) {
    throw new Error(insertErr.message);
  }

  let updatedShipment = existingShipment as Shipment;
  const patch: Partial<Shipment> = {};
  if (input.nomorAWB && input.nomorAWB.trim()) {
    patch.nomorAWB = input.nomorAWB.trim();
  }
  if (input.nomorBL && input.nomorBL.trim()) {
    patch.nomorBL = input.nomorBL.trim();
  }

  if (Object.keys(patch).length > 0) {
    const { data: patched } = await supabase
      .from("Shipment")
      .update(patch)
      .eq("idShipment", input.idShipment)
      .select("*")
      .single();
    if (patched) updatedShipment = patched as Shipment;
  }

  return { document: doc, shipment: updatedShipment };
}

export async function readShippingDocumentFile(idDocument: string): Promise<{
  doc: ShippingDocument;
  buffer: Buffer;
  contentType: string;
} | null> {
  let doc: ShippingDocument | null = null;

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    doc = db.ShippingDocument.find((d) => d.idDocument === idDocument) ?? null;
    if (!doc) return null;

    const localFilePath = path.join(
      LOCAL_UPLOAD_DIR,
      `${doc.idDocument}-${doc.namaFile}`
    );
    const isPdf = doc.namaFile.toLowerCase().endsWith(".pdf");
    const contentType = isPdf ? "application/pdf" : "image/jpeg";

    if (fs.existsSync(localFilePath)) {
      return {
        doc,
        buffer: fs.readFileSync(localFilePath),
        contentType,
      };
    }

    // Untuk dokumen seed demo awal yang belum punya berkas fisik, kembalikan dokumen ringkasan PDF valid minimal
    const placeholderText = `PT HGINDO - Dokumen Pengiriman\nID Dokumen: ${doc.idDocument}\nShipment: ${doc.idShipment}\nJenis: ${doc.jenisDokumen}\nNama File: ${doc.namaFile}\n`;
    return {
      doc,
      buffer: Buffer.from(placeholderText, "utf8"),
      contentType: "text/plain; charset=utf-8",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("ShippingDocument")
    .select("*")
    .eq("idDocument", idDocument)
    .maybeSingle();

  if (!data) return null;
  doc = data as ShippingDocument;

  const storagePath = `${doc.idShipment}/${doc.idDocument}-${doc.namaFile}`;
  const { data: fileBlob, error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .download(storagePath);

  if (error || !fileBlob) {
    const placeholderText = `PT HGINDO - Dokumen Pengiriman\nID Dokumen: ${doc.idDocument}\nShipment: ${doc.idShipment}\nJenis: ${doc.jenisDokumen}\nNama File: ${doc.namaFile}\n`;
    return {
      doc,
      buffer: Buffer.from(placeholderText, "utf8"),
      contentType: "text/plain; charset=utf-8",
    };
  }

  const arrayBuf = await fileBlob.arrayBuffer();
  const isPdf = doc.namaFile.toLowerCase().endsWith(".pdf");
  return {
    doc,
    buffer: Buffer.from(arrayBuf),
    contentType: isPdf ? "application/pdf" : "image/jpeg",
  };
}

// ============================================================================
// UC-05: ASSIGN OVERSEAS AGENT TO SHIPMENT
// ============================================================================

export async function assignOverseasAgentToShipment(
  idShipment: string,
  idAgent: string
): Promise<{ shipment: Shipment; overseasAgent: OverseasAgent }> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const shipmentIdx = db.Shipment.findIndex(
      (s) => s.idShipment === idShipment
    );
    if (shipmentIdx === -1) {
      throw new Error("Data shipment tidak ditemukan.");
    }
    const agent = db.OverseasAgent.find((a) => a.idAgent === idAgent);
    if (!agent) {
      throw new Error("Data agen luar negeri tidak ditemukan.");
    }

    const updated = { ...db.Shipment[shipmentIdx], idAgent };
    db.Shipment[shipmentIdx] = updated;
    writeDemoDb(db);
    return { shipment: updated, overseasAgent: agent };
  }

  const supabase = await createSupabaseServerClient();
  const { data: agent } = await supabase
    .from("OverseasAgent")
    .select("*")
    .eq("idAgent", idAgent)
    .maybeSingle();

  if (!agent) {
    throw new Error("Data agen luar negeri tidak ditemukan.");
  }

  const { data: updated, error } = await supabase
    .from("Shipment")
    .update({ idAgent })
    .eq("idShipment", idShipment)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!updated) throw new Error("Data shipment tidak ditemukan.");

  return {
    shipment: updated as Shipment,
    overseasAgent: agent as OverseasAgent,
  };
}

// ============================================================================
// UC-07 & EMAIL LOG HELPER
// ============================================================================

export async function getEmailTemplateByStage(
  stage: EmailTemplateStage
): Promise<EmailTemplate | null> {
  if (!isSupabaseConfigured()) {
    return (
      readDemoDb().EmailTemplate.find((t) => t.tahapanStatus === stage) ?? null
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("EmailTemplate")
    .select("*")
    .eq("tahapanStatus", stage)
    .maybeSingle();

  return (data as EmailTemplate | null) ?? null;
}

export async function recordEmailLogAndMaybeUpdateStatus(input: {
  idShipment: string;
  idTemplate: string;
  recipientEmail: string;
  deliveryStatus: DeliveryStatus;
  errorMessage: string | null;
  newShipmentStatus?: ShipmentStatus;
}): Promise<{ emailLog: EmailLog; shipment: Shipment }> {
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const shipmentIdx = db.Shipment.findIndex(
      (s) => s.idShipment === input.idShipment
    );
    if (shipmentIdx === -1) {
      throw new Error("Data shipment tidak ditemukan.");
    }

    const idEmailLog = nextSequentialId(
      db.EmailLog.map((e) => e.idEmailLog),
      "EML-",
      4
    );

    const emailLog: EmailLog = {
      idEmailLog,
      idShipment: input.idShipment,
      idTemplate: input.idTemplate,
      recipientEmail: input.recipientEmail,
      sentTimestamp: nowIso,
      deliveryStatus: input.deliveryStatus,
      errorMessage: input.errorMessage,
    };
    db.EmailLog.push(emailLog);

    const updatedShipment = { ...db.Shipment[shipmentIdx] };
    if (input.newShipmentStatus) {
      updatedShipment.statusTerakhir = input.newShipmentStatus;
      db.Shipment[shipmentIdx] = updatedShipment;
    }

    writeDemoDb(db);
    return { emailLog, shipment: updatedShipment };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existingLogs } = await supabase
    .from("EmailLog")
    .select("idEmailLog");
  const idEmailLog = nextSequentialId(
    (existingLogs ?? []).map((r: { idEmailLog: string }) => r.idEmailLog),
    "EML-",
    4
  );

  const emailLog: EmailLog = {
    idEmailLog,
    idShipment: input.idShipment,
    idTemplate: input.idTemplate,
    recipientEmail: input.recipientEmail,
    sentTimestamp: nowIso,
    deliveryStatus: input.deliveryStatus,
    errorMessage: input.errorMessage,
  };

  const { error: logErr } = await supabase.from("EmailLog").insert(emailLog);
  if (logErr) throw new Error(logErr.message);

  let shipment: Shipment;
  if (input.newShipmentStatus) {
    const { data: updated, error: sErr } = await supabase
      .from("Shipment")
      .update({ statusTerakhir: input.newShipmentStatus })
      .eq("idShipment", input.idShipment)
      .select("*")
      .single();
    if (sErr || !updated) throw new Error(sErr?.message || "Gagal update status.");
    shipment = updated as Shipment;
  } else {
    const { data: current, error: sErr } = await supabase
      .from("Shipment")
      .select("*")
      .eq("idShipment", input.idShipment)
      .single();
    if (sErr || !current) throw new Error(sErr?.message || "Shipment tidak ditemukan.");
    shipment = current as Shipment;
  }

  return { emailLog, shipment };
}

export async function listAllShippingDocuments(): Promise<ShippingDocument[]> {
  if (!isSupabaseConfigured()) {
    return [...readDemoDb().ShippingDocument].sort(
      (a, b) =>
        new Date(b.tanggalUpload).getTime() -
        new Date(a.tanggalUpload).getTime()
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ShippingDocument")
    .select("*")
    .order("tanggalUpload", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as ShippingDocument[];
}
