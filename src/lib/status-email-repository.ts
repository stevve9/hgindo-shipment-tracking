import { computeShipmentPrediction } from "@/lib/ai-engine";
import { getShipmentDetail } from "@/lib/booking-repository";
import {
  EMAIL_TEMPLATE_STAGES,
  findInvalidPlaceholders,
  getNextValidTrackingStage,
  isValidEmail,
} from "@/lib/constants";
import { readDemoDb, writeDemoDb } from "@/lib/demo-store";
import { dispatchEmail, renderEmailFromTemplate } from "@/lib/email-service";
import { nextSequentialId } from "@/lib/id-generator";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AIPrediction,
  EmailLog,
  EmailTemplate,
  EmailTemplateStage,
  Shipment,
  TrackingStage,
  TrackingStatusLog,
} from "@/types/database";

/**
 * Repository untuk Tahap 4:
 * - UC-02: Manage Email Templates
 * - UC-08: Update Shipment Status (+ hitung ulang AIPrediction)
 * - UC-09: Send Pre-Alert Email
 * - UC-10: Track Email Delivery Logs & Resend
 */

// ============================================================================
// UC-02: EMAIL TEMPLATES
// ============================================================================

export async function listEmailTemplates(): Promise<EmailTemplate[]> {
  const stageOrder = new Map<string, number>(
    EMAIL_TEMPLATE_STAGES.map((stage, idx) => [stage, idx])
  );

  if (!isSupabaseConfigured()) {
    return [...readDemoDb().EmailTemplate].sort(
      (a, b) =>
        (stageOrder.get(a.tahapanStatus) ?? 99) -
        (stageOrder.get(b.tahapanStatus) ?? 99)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("EmailTemplate")
    .select("idTemplate, namaTemplate, tahapanStatus, emailSubject, emailBody");

  if (error) throw new Error(error.message);

  return ((data ?? []) as EmailTemplate[]).sort(
    (a, b) =>
      (stageOrder.get(a.tahapanStatus) ?? 99) -
      (stageOrder.get(b.tahapanStatus) ?? 99)
  );
}

export async function saveEmailTemplate(input: {
  idTemplate?: string;
  namaTemplate: string;
  tahapanStatus: EmailTemplateStage;
  emailSubject: string;
  emailBody: string;
}): Promise<{ ok: true; data: EmailTemplate } | { ok: false; error: string }> {
  const namaTemplate = input.namaTemplate.trim();
  const emailSubject = input.emailSubject.trim();
  const emailBody = input.emailBody.trim();

  if (!namaTemplate || !emailSubject || !emailBody) {
    return {
      ok: false,
      error: "Nama template, subjek, dan isi email wajib diisi.",
    };
  }

  if (!EMAIL_TEMPLATE_STAGES.includes(input.tahapanStatus)) {
    return { ok: false, error: "Tahapan status template tidak valid." };
  }

  // UC-02 Kondisi gagal: Format placeholder tidak valid
  const invalidTokens = findInvalidPlaceholders(
    `${emailSubject}\n${emailBody}`
  );
  if (invalidTokens.length > 0) {
    return {
      ok: false,
      error: `Format placeholder tidak valid: ${invalidTokens.join(", ")}. Gunakan hanya placeholder baku yang diizinkan.`,
    };
  }

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();

    if (input.idTemplate) {
      const idx = db.EmailTemplate.findIndex(
        (t) => t.idTemplate === input.idTemplate
      );
      if (idx === -1) {
        return { ok: false, error: "Template email tidak ditemukan." };
      }
      const conflict = db.EmailTemplate.find(
        (t) =>
          t.tahapanStatus === input.tahapanStatus &&
          t.idTemplate !== input.idTemplate
      );
      if (conflict) {
        return {
          ok: false,
          error: `Tahapan "${input.tahapanStatus}" sudah memiliki template (${conflict.idTemplate}).`,
        };
      }
      const updated: EmailTemplate = {
        idTemplate: input.idTemplate,
        namaTemplate,
        tahapanStatus: input.tahapanStatus,
        emailSubject,
        emailBody,
      };
      db.EmailTemplate[idx] = updated;
      writeDemoDb(db);
      return { ok: true, data: updated };
    }

    // Mode create: cek apakah tahapan sudah punya template
    const existingStage = db.EmailTemplate.find(
      (t) => t.tahapanStatus === input.tahapanStatus
    );
    if (existingStage) {
      return {
        ok: false,
        error: `Tahapan "${input.tahapanStatus}" sudah memiliki template. Silakan ubah template yang ada.`,
      };
    }

    const idTemplate = nextSequentialId(
      db.EmailTemplate.map((t) => t.idTemplate),
      "TPL-",
      3
    );
    const created: EmailTemplate = {
      idTemplate,
      namaTemplate,
      tahapanStatus: input.tahapanStatus,
      emailSubject,
      emailBody,
    };
    db.EmailTemplate.push(created);
    writeDemoDb(db);
    return { ok: true, data: created };
  }

  const supabase = await createSupabaseServerClient();

  if (input.idTemplate) {
    const { data: conflict } = await supabase
      .from("EmailTemplate")
      .select("idTemplate")
      .eq("tahapanStatus", input.tahapanStatus)
      .neq("idTemplate", input.idTemplate)
      .maybeSingle();

    if (conflict) {
      return {
        ok: false,
        error: `Tahapan "${input.tahapanStatus}" sudah memiliki template.`,
      };
    }

    const { data, error } = await supabase
      .from("EmailTemplate")
      .update({
        namaTemplate,
        tahapanStatus: input.tahapanStatus,
        emailSubject,
        emailBody,
      })
      .eq("idTemplate", input.idTemplate)
      .select("*")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "Template email tidak ditemukan." };
    return { ok: true, data: data as EmailTemplate };
  }

  const { data: dup } = await supabase
    .from("EmailTemplate")
    .select("idTemplate")
    .eq("tahapanStatus", input.tahapanStatus)
    .maybeSingle();

  if (dup) {
    return {
      ok: false,
      error: `Tahapan "${input.tahapanStatus}" sudah memiliki template. Silakan ubah template yang ada.`,
    };
  }

  const { data: allIds } = await supabase
    .from("EmailTemplate")
    .select("idTemplate");
  const idTemplate = nextSequentialId(
    (allIds ?? []).map((r: { idTemplate: string }) => r.idTemplate),
    "TPL-",
    3
  );

  const created: EmailTemplate = {
    idTemplate,
    namaTemplate,
    tahapanStatus: input.tahapanStatus,
    emailSubject,
    emailBody,
  };

  const { data, error } = await supabase
    .from("EmailTemplate")
    .insert(created)
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: data as EmailTemplate };
}

// ============================================================================
// UC-08: UPDATE SHIPMENT STATUS (+ RECALCULATE AI PREDICTION)
// ============================================================================

export async function listAllStatusLogs(): Promise<TrackingStatusLog[]> {
  if (!isSupabaseConfigured()) {
    return [...readDemoDb().TrackingStatusLog].sort(
      (a, b) =>
        new Date(b.tanggalWaktuAktual).getTime() -
        new Date(a.tanggalWaktuAktual).getTime()
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("TrackingStatusLog")
    .select("*")
    .order("tanggalWaktuAktual", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as TrackingStatusLog[];
}

export async function updateShipmentStatusWithAI(input: {
  idShipment: string;
  tahapanStatus: TrackingStage;
  lokasiAktual: string;
  tanggalWaktuAktual: string;
  catatan: string | null;
  updatedBy: string;
}): Promise<
  | {
      ok: true;
      data: {
        shipment: Shipment;
        statusLog: TrackingStatusLog;
        prediction: AIPrediction;
      };
    }
  | { ok: false; error: string }
> {
  const lokasiAktual = input.lokasiAktual.trim();
  const updatedBy = input.updatedBy.trim();
  const parsedDate = new Date(input.tanggalWaktuAktual);

  if (!input.tanggalWaktuAktual || Number.isNaN(parsedDate.getTime())) {
    return { ok: false, error: "Tanggal dan waktu aktual wajib diisi." };
  }
  if (!lokasiAktual) {
    return { ok: false, error: "Lokasi aktual wajib diisi." };
  }
  if (!updatedBy) {
    return { ok: false, error: "Nama agen pembaru wajib diisi." };
  }

  const isoTime = parsedDate.toISOString();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const sIdx = db.Shipment.findIndex(
      (s) => s.idShipment === input.idShipment
    );
    if (sIdx === -1) {
      return { ok: false, error: "Shipment tidak ditemukan." };
    }

    const shipment = db.Shipment[sIdx];
    const expectedNext = getNextValidTrackingStage(shipment.statusTerakhir);

    if (!expectedNext) {
      return {
        ok: false,
        error:
          "Shipment ini sudah berstatus Landing dan tidak dapat diperbarui lagi.",
      };
    }

    if (input.tahapanStatus !== expectedNext) {
      return {
        ok: false,
        error: `Urutan status tidak valid. Tahapan berikutnya setelah "${shipment.statusTerakhir}" adalah "${expectedNext}".`,
      };
    }

    const idStatusLog = nextSequentialId(
      db.TrackingStatusLog.map((l) => l.idStatusLog),
      "LOG-",
      4
    );

    const statusLog: TrackingStatusLog = {
      idStatusLog,
      idShipment: shipment.idShipment,
      tahapanStatus: input.tahapanStatus,
      lokasiAktual,
      tanggalWaktuAktual: isoTime,
      catatan: input.catatan?.trim() || null,
      updatedBy,
    };

    const updatedShipment: Shipment = {
      ...shipment,
      statusTerakhir: input.tahapanStatus,
    };

    db.TrackingStatusLog.push(statusLog);
    db.Shipment[sIdx] = updatedShipment;

    const shipmentLogs = db.TrackingStatusLog.filter(
      (l) => l.idShipment === shipment.idShipment
    );
    const computed = computeShipmentPrediction(updatedShipment, shipmentLogs);

    const idPrediction = nextSequentialId(
      db.AIPrediction.map((p) => p.idPrediction),
      "PRD-",
      4
    );

    const prediction: AIPrediction = {
      idPrediction,
      idShipment: shipment.idShipment,
      idStatusLog,
      predictedETA: computed.predictedETA,
      estimatedDelayDays: computed.estimatedDelayDays,
      delayRiskScore: computed.delayRiskScore,
      riskCategory: computed.riskCategory,
      remainingFreeTime: computed.remainingFreeTime,
      lastCalculated: computed.lastCalculated,
    };

    db.AIPrediction.push(prediction);
    writeDemoDb(db);

    return {
      ok: true,
      data: { shipment: updatedShipment, statusLog, prediction },
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existingShipment } = await supabase
    .from("Shipment")
    .select("*")
    .eq("idShipment", input.idShipment)
    .maybeSingle();

  if (!existingShipment) {
    return { ok: false, error: "Shipment tidak ditemukan." };
  }

  const shipment = existingShipment as Shipment;
  const expectedNext = getNextValidTrackingStage(shipment.statusTerakhir);

  if (!expectedNext) {
    return {
      ok: false,
      error:
        "Shipment ini sudah berstatus Landing dan tidak dapat diperbarui lagi.",
    };
  }

  if (input.tahapanStatus !== expectedNext) {
    return {
      ok: false,
      error: `Urutan status tidak valid. Tahapan berikutnya setelah "${shipment.statusTerakhir}" adalah "${expectedNext}".`,
    };
  }

  const { data: logIds } = await supabase
    .from("TrackingStatusLog")
    .select("idStatusLog");
  const idStatusLog = nextSequentialId(
    (logIds ?? []).map((r: { idStatusLog: string }) => r.idStatusLog),
    "LOG-",
    4
  );

  const statusLog: TrackingStatusLog = {
    idStatusLog,
    idShipment: shipment.idShipment,
    tahapanStatus: input.tahapanStatus,
    lokasiAktual,
    tanggalWaktuAktual: isoTime,
    catatan: input.catatan?.trim() || null,
    updatedBy,
  };

  const { error: logErr } = await supabase
    .from("TrackingStatusLog")
    .insert(statusLog);
  if (logErr) return { ok: false, error: logErr.message };

  const { data: updatedShipmentData, error: sErr } = await supabase
    .from("Shipment")
    .update({ statusTerakhir: input.tahapanStatus })
    .eq("idShipment", shipment.idShipment)
    .select("*")
    .single();

  if (sErr || !updatedShipmentData) {
    return { ok: false, error: sErr?.message || "Gagal memperbarui shipment." };
  }

  const updatedShipment = updatedShipmentData as Shipment;

  const { data: shipmentLogsData } = await supabase
    .from("TrackingStatusLog")
    .select("*")
    .eq("idShipment", shipment.idShipment);

  const computed = computeShipmentPrediction(
    updatedShipment,
    (shipmentLogsData ?? []) as TrackingStatusLog[]
  );

  const { data: predIds } = await supabase
    .from("AIPrediction")
    .select("idPrediction");
  const idPrediction = nextSequentialId(
    (predIds ?? []).map((r: { idPrediction: string }) => r.idPrediction),
    "PRD-",
    4
  );

  const prediction: AIPrediction = {
    idPrediction,
    idShipment: shipment.idShipment,
    idStatusLog,
    predictedETA: computed.predictedETA,
    estimatedDelayDays: computed.estimatedDelayDays,
    delayRiskScore: computed.delayRiskScore,
    riskCategory: computed.riskCategory,
    remainingFreeTime: computed.remainingFreeTime,
    lastCalculated: computed.lastCalculated,
  };

  await supabase.from("AIPrediction").insert(prediction);

  return {
    ok: true,
    data: { shipment: updatedShipment, statusLog, prediction },
  };
}

// ============================================================================
// UC-09: SEND PRE-ALERT EMAIL
// ============================================================================

function buildDefaultFallbackTemplate(stage: EmailTemplateStage): EmailTemplate {
  if (stage === "High-Risk Alert") {
    return {
      idTemplate: "TPL-005",
      namaTemplate: "Peringatan Risiko Demurrage (High-Risk)",
      tahapanStatus: stage,
      emailSubject:
        "[PENTING · HGINDO] Peringatan Risiko Demurrage · {{nomor_booking}}",
      emailBody:
        "Yth. {{nama_customer}},\n\nPeringatan dini: shipment Anda {{nomor_booking}} ({{nomor_awb_bl}}) pada rute {{rute}} terdeteksi memiliki risiko demurrage tinggi dan mendekati batas akhir free time storage di {{lokasi}}.\nEstimasi ETA: {{eta}}\n\nMohon segera mempercepat proses pengambilan dokumen dan customs clearance agar terhindar dari biaya penumpukan tambahan.",
    };
  }
  return {
    idTemplate: "TPL-003",
    namaTemplate: `Default Pre-Alert ${stage}`,
    tahapanStatus: stage,
    emailSubject: `[HGINDO] Pre-Alert ${stage} · {{nomor_booking}}`,
    emailBody: `Yth. {{nama_customer}},\n\nStatus shipment Anda ({{nomor_booking}} / {{nomor_awb_bl}}) saat ini berada pada tahap ${stage} di {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}.`,
  };
}

export async function sendPreAlertForShipment(input: {
  idShipment: string;
  stage: EmailTemplateStage;
  recipientEmail?: string;
  isTest?: boolean;
}): Promise<
  | {
      ok: true;
      data: {
        emailLog: EmailLog;
        provider: "gmail" | "resend" | "simulation";
        usedFallbackTemplate: boolean;
        renderedSubject: string;
      };
    }
  | {
      ok: false;
      error: string;
      emailLog?: EmailLog;
    }
> {
  const detail = await getShipmentDetail(input.idShipment);
  if (!detail) {
    return { ok: false, error: "Data shipment tidak ditemukan." };
  }

  const { shipment, customer, documents, latestPrediction, statusLogs } = detail;
  if (!customer) {
    return { ok: false, error: "Data customer shipment tidak ditemukan." };
  }

  const targetEmail = (input.recipientEmail || customer.email).trim();
  if (!isValidEmail(targetEmail)) {
    return { ok: false, error: "Alamat email penerima tidak valid." };
  }

  const templates = await listEmailTemplates();
  const exactTemplate = templates.find((t) => t.tahapanStatus === input.stage);
  const usedFallbackTemplate = !exactTemplate;

  // Pakai template default jika template tahap belum ada (UC-09 Kondisi gagal)
  const fallbackTemplate = buildDefaultFallbackTemplate(input.stage);
  const templateToUse = exactTemplate ?? {
    ...fallbackTemplate,
    idTemplate: templates[0]?.idTemplate ?? fallbackTemplate.idTemplate,
  };

  const rendered = renderEmailFromTemplate({
    template: templateToUse,
    shipment,
    customer,
    latestPrediction,
    latestLog: statusLogs[0] ?? null,
    documents,
    includeTrackingLink: true,
  });

  const subject = input.isTest ? `[UJI] ${rendered.subject}` : rendered.subject;

  const sendRes = await dispatchEmail({
    to: targetEmail,
    subject,
    body: rendered.body,
  });

  const nowIso = new Date().toISOString();
  let emailLog: EmailLog;

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const idEmailLog = nextSequentialId(
      db.EmailLog.map((e) => e.idEmailLog),
      "EML-",
      4
    );
    emailLog = {
      idEmailLog,
      idShipment: shipment.idShipment,
      idTemplate: templateToUse.idTemplate,
      recipientEmail: targetEmail,
      sentTimestamp: nowIso,
      deliveryStatus: sendRes.delivered ? "Terkirim" : "Gagal Kirim",
      errorMessage: sendRes.errorMessage,
    };
    db.EmailLog.push(emailLog);
    writeDemoDb(db);
  } else {
    const supabase = await createSupabaseServerClient();
    const { data: logIds } = await supabase
      .from("EmailLog")
      .select("idEmailLog");
    const idEmailLog = nextSequentialId(
      (logIds ?? []).map((r: { idEmailLog: string }) => r.idEmailLog),
      "EML-",
      4
    );
    emailLog = {
      idEmailLog,
      idShipment: shipment.idShipment,
      idTemplate: templateToUse.idTemplate,
      recipientEmail: targetEmail,
      sentTimestamp: nowIso,
      deliveryStatus: sendRes.delivered ? "Terkirim" : "Gagal Kirim",
      errorMessage: sendRes.errorMessage,
    };
    const { error } = await supabase.from("EmailLog").insert(emailLog);
    if (error) {
      return { ok: false, error: error.message };
    }
  }

  if (!sendRes.delivered) {
    return {
      ok: false,
      error: `Pengiriman email gagal: ${sendRes.errorMessage}. Tercatat sebagai Gagal Kirim di log.`,
      emailLog,
    };
  }

  return {
    ok: true,
    data: {
      emailLog,
      provider: sendRes.provider,
      usedFallbackTemplate,
      renderedSubject: subject,
    },
  };
}

// ============================================================================
// UC-10: EMAIL DELIVERY LOGS & RESEND
// ============================================================================

export interface EmailLogItem {
  log: EmailLog;
  templateName: string;
  tahapanStatus: string;
  customerName: string;
}

export async function listEmailLogsDetailed(): Promise<EmailLogItem[]> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const tplMap = new Map(db.EmailTemplate.map((t) => [t.idTemplate, t]));
    const shpMap = new Map(db.Shipment.map((s) => [s.idShipment, s]));
    const custMap = new Map(db.Customer.map((c) => [c.idCustomer, c]));

    return [...db.EmailLog]
      .sort(
        (a, b) =>
          new Date(b.sentTimestamp).getTime() -
          new Date(a.sentTimestamp).getTime()
      )
      .map((log) => {
        const tpl = tplMap.get(log.idTemplate);
        const shp = shpMap.get(log.idShipment);
        const cust = shp ? custMap.get(shp.idCustomer) : undefined;
        return {
          log,
          templateName: tpl?.namaTemplate ?? log.idTemplate,
          tahapanStatus: tpl?.tahapanStatus ?? "—",
          customerName: cust?.nama ?? "—",
        };
      });
  }

  const supabase = await createSupabaseServerClient();
  const [eRes, tRes, sRes, cRes] = await Promise.all([
    supabase
      .from("EmailLog")
      .select("*")
      .order("sentTimestamp", { ascending: false }),
    supabase.from("EmailTemplate").select("*"),
    supabase.from("Shipment").select("idShipment, idCustomer"),
    supabase.from("Customer").select("idCustomer, nama"),
  ]);

  if (eRes.error) throw new Error(eRes.error.message);

  const tplMap = new Map(
    ((tRes.data ?? []) as EmailTemplate[]).map((t) => [t.idTemplate, t])
  );
  const shpMap = new Map(
    ((sRes.data ?? []) as { idShipment: string; idCustomer: string }[]).map(
      (s) => [s.idShipment, s]
    )
  );
  const custMap = new Map(
    ((cRes.data ?? []) as { idCustomer: string; nama: string }[]).map((c) => [
      c.idCustomer,
      c,
    ])
  );

  return ((eRes.data ?? []) as EmailLog[]).map((log) => {
    const tpl = tplMap.get(log.idTemplate);
    const shp = shpMap.get(log.idShipment);
    const cust = shp ? custMap.get(shp.idCustomer) : undefined;
    return {
      log,
      templateName: tpl?.namaTemplate ?? log.idTemplate,
      tahapanStatus: tpl?.tahapanStatus ?? "—",
      customerName: cust?.nama ?? "—",
    };
  });
}

export async function resendFailedEmailLogs(
  ids: string[]
): Promise<{
  updated: EmailLog[];
  succeededCount: number;
  failedCount: number;
}> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  const updated: EmailLog[] = [];
  let succeededCount = 0;
  let failedCount = 0;

  const templates = await listEmailTemplates();
  const tplMap = new Map(templates.map((t) => [t.idTemplate, t]));

  for (const idEmailLog of uniqueIds) {
    let existing: EmailLog | null = null;

    if (!isSupabaseConfigured()) {
      existing =
        readDemoDb().EmailLog.find((l) => l.idEmailLog === idEmailLog) ?? null;
    } else {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase
        .from("EmailLog")
        .select("*")
        .eq("idEmailLog", idEmailLog)
        .maybeSingle();
      existing = (data as EmailLog | null) ?? null;
    }

    if (!existing) continue;

    const detail = await getShipmentDetail(existing.idShipment);
    const tpl =
      tplMap.get(existing.idTemplate) ??
      buildDefaultFallbackTemplate("Departure");

    const rendered =
      detail && detail.customer
        ? renderEmailFromTemplate({
            template: tpl,
            shipment: detail.shipment,
            customer: detail.customer,
            latestPrediction: detail.latestPrediction,
            latestLog: detail.statusLogs[0] ?? null,
            documents: detail.documents,
            includeTrackingLink: true,
          })
        : {
            subject: tpl.emailSubject,
            body: tpl.emailBody,
          };

    const recipient = detail?.customer?.email || existing.recipientEmail;
    const sendRes = await dispatchEmail({
      to: recipient,
      subject: rendered.subject,
      body: rendered.body,
    });

    const newLog: EmailLog = {
      ...existing,
      recipientEmail: recipient,
      sentTimestamp: new Date().toISOString(),
      deliveryStatus: sendRes.delivered ? "Terkirim" : "Gagal Kirim",
      errorMessage: sendRes.errorMessage,
    };

    if (sendRes.delivered) {
      succeededCount += 1;
    } else {
      failedCount += 1;
    }

    if (!isSupabaseConfigured()) {
      const db = readDemoDb();
      const idx = db.EmailLog.findIndex((l) => l.idEmailLog === idEmailLog);
      if (idx !== -1) {
        db.EmailLog[idx] = newLog;
        writeDemoDb(db);
      }
    } else {
      const supabase = await createSupabaseServerClient();
      await supabase
        .from("EmailLog")
        .update({
          recipientEmail: newLog.recipientEmail,
          sentTimestamp: newLog.sentTimestamp,
          deliveryStatus: newLog.deliveryStatus,
          errorMessage: newLog.errorMessage,
        })
        .eq("idEmailLog", idEmailLog);
    }

    updated.push(newLog);
  }

  return { updated, succeededCount, failedCount };
}
