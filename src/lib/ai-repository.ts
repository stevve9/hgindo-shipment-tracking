import {
  calculateStandardETA,
  computeShipmentPrediction,
} from "@/lib/ai-engine";
import { readDemoDb, writeDemoDb } from "@/lib/demo-store";
import { nextSequentialId } from "@/lib/id-generator";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AIPrediction,
  Customer,
  Shipment,
  TrackingStatusLog,
} from "@/types/database";

/**
 * Repository Analisis AI (UC-06 & UC-12).
 * Mendukung penyimpanan hasil prediksi ulang ke tabel AIPrediction pada
 * Supabase Postgres maupun Mode Demo Lokal.
 */

export interface ShipmentPredictionView {
  shipment: Shipment;
  customer: Customer | null;
  prediction: AIPrediction | null;
  history: AIPrediction[];
  standardETA: string;
}

export async function listShipmentsWithPredictions(): Promise<
  ShipmentPredictionView[]
> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const custMap = new Map(db.Customer.map((c) => [c.idCustomer, c]));

    const historyMap = new Map<string, AIPrediction[]>();
    [...db.AIPrediction]
      .sort(
        (a, b) =>
          new Date(b.lastCalculated).getTime() -
          new Date(a.lastCalculated).getTime()
      )
      .forEach((p) => {
        const list = historyMap.get(p.idShipment) ?? [];
        list.push(p);
        historyMap.set(p.idShipment, list);
      });

    return [...db.Shipment]
      .sort(
        (a, b) =>
          new Date(b.tanggalBooking).getTime() -
          new Date(a.tanggalBooking).getTime()
      )
      .map((shipment) => {
        const history = historyMap.get(shipment.idShipment) ?? [];
        return {
          shipment,
          customer: custMap.get(shipment.idCustomer) ?? null,
          prediction: history[0] ?? null,
          history,
          standardETA: calculateStandardETA(shipment).toISOString(),
        };
      });
  }

  const supabase = await createSupabaseServerClient();
  const [sRes, cRes, pRes] = await Promise.all([
    supabase
      .from("Shipment")
      .select("*")
      .order("tanggalBooking", { ascending: false }),
    supabase.from("Customer").select("*"),
    supabase
      .from("AIPrediction")
      .select("*")
      .order("lastCalculated", { ascending: false }),
  ]);

  if (sRes.error) throw new Error(sRes.error.message);

  const custMap = new Map(
    ((cRes.data ?? []) as Customer[]).map((c) => [c.idCustomer, c])
  );
  const historyMap = new Map<string, AIPrediction[]>();
  for (const p of (pRes.data ?? []) as AIPrediction[]) {
    const list = historyMap.get(p.idShipment) ?? [];
    list.push(p);
    historyMap.set(p.idShipment, list);
  }

  return ((sRes.data ?? []) as Shipment[]).map((shipment) => {
    const history = historyMap.get(shipment.idShipment) ?? [];
    return {
      shipment,
      customer: custMap.get(shipment.idCustomer) ?? null,
      prediction: history[0] ?? null,
      history,
      standardETA: calculateStandardETA(shipment).toISOString(),
    };
  });
}

/**
 * Menghitung ulang prediksi AI untuk satu shipment (atau seluruh shipment aktif)
 * dan menyimpannya ke tabel AIPrediction.
 */
export async function recalculateAIPredictions(
  targetShipmentId?: string
): Promise<AIPrediction[]> {
  const now = new Date();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const targets = targetShipmentId
      ? db.Shipment.filter((s) => s.idShipment === targetShipmentId)
      : db.Shipment;

    const created: AIPrediction[] = [];
    for (const shipment of targets) {
      const logs = db.TrackingStatusLog.filter(
        (l) => l.idShipment === shipment.idShipment
      ).sort(
        (a, b) =>
          new Date(b.tanggalWaktuAktual).getTime() -
          new Date(a.tanggalWaktuAktual).getTime()
      );

      const computed = computeShipmentPrediction(shipment, logs, now);
      const idPrediction = nextSequentialId(
        db.AIPrediction.map((p) => p.idPrediction),
        "PRD-",
        4
      );

      const pred: AIPrediction = {
        idPrediction,
        idShipment: shipment.idShipment,
        idStatusLog: logs[0]?.idStatusLog ?? null,
        predictedETA: computed.predictedETA,
        estimatedDelayDays: computed.estimatedDelayDays,
        delayRiskScore: computed.delayRiskScore,
        riskCategory: computed.riskCategory,
        remainingFreeTime: computed.remainingFreeTime,
        lastCalculated: computed.lastCalculated,
      };

      db.AIPrediction.push(pred);
      created.push(pred);
    }

    writeDemoDb(db);
    return created;
  }

  const supabase = await createSupabaseServerClient();
  const sQuery = targetShipmentId
    ? supabase.from("Shipment").select("*").eq("idShipment", targetShipmentId)
    : supabase.from("Shipment").select("*");

  const [{ data: shipmentsData, error: sErr }, { data: logsData }, { data: predIds }] =
    await Promise.all([
      sQuery,
      supabase
        .from("TrackingStatusLog")
        .select("*")
        .order("tanggalWaktuAktual", { ascending: false }),
      supabase.from("AIPrediction").select("idPrediction"),
    ]);

  if (sErr) throw new Error(sErr.message);

  const existingIds = (predIds ?? []).map(
    (r: { idPrediction: string }) => r.idPrediction
  );
  const allLogs = (logsData ?? []) as TrackingStatusLog[];
  const created: AIPrediction[] = [];

  for (const shipment of (shipmentsData ?? []) as Shipment[]) {
    const logs = allLogs.filter((l) => l.idShipment === shipment.idShipment);
    const computed = computeShipmentPrediction(shipment, logs, now);
    const idPrediction = nextSequentialId(existingIds, "PRD-", 4);
    existingIds.push(idPrediction);

    const pred: AIPrediction = {
      idPrediction,
      idShipment: shipment.idShipment,
      idStatusLog: logs[0]?.idStatusLog ?? null,
      predictedETA: computed.predictedETA,
      estimatedDelayDays: computed.estimatedDelayDays,
      delayRiskScore: computed.delayRiskScore,
      riskCategory: computed.riskCategory,
      remainingFreeTime: computed.remainingFreeTime,
      lastCalculated: computed.lastCalculated,
    };

    created.push(pred);
  }

  if (created.length > 0) {
    const { error: insErr } = await supabase.from("AIPrediction").insert(created);
    if (insErr) throw new Error(insErr.message);
  }

  return created;
}

/**
 * Memperbarui (UPDATE) record AIPrediction terakhir untuk suatu shipment dengan
 * hasil kalkulasi terbaru. Jika belum ada record sebelumnya, membuat record baru.
 */
export async function updateLatestAIPrediction(
  targetShipmentId: string
): Promise<{ prediction: AIPrediction; operation: "created" | "updated" }> {
  const now = new Date();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const shipment = db.Shipment.find((s) => s.idShipment === targetShipmentId);
    if (!shipment) {
      throw new Error(`Shipment ${targetShipmentId} tidak ditemukan.`);
    }

    const logs = db.TrackingStatusLog.filter(
      (l) => l.idShipment === shipment.idShipment
    ).sort(
      (a, b) =>
        new Date(b.tanggalWaktuAktual).getTime() -
        new Date(a.tanggalWaktuAktual).getTime()
    );

    const computed = computeShipmentPrediction(shipment, logs, now);

    const existingForShipment = db.AIPrediction.filter(
      (p) => p.idShipment === shipment.idShipment
    ).sort(
      (a, b) =>
        new Date(b.lastCalculated).getTime() -
        new Date(a.lastCalculated).getTime()
    );

    const latest = existingForShipment[0];
    if (latest) {
      const updated: AIPrediction = {
        ...latest,
        idStatusLog: logs[0]?.idStatusLog ?? latest.idStatusLog,
        predictedETA: computed.predictedETA,
        estimatedDelayDays: computed.estimatedDelayDays,
        delayRiskScore: computed.delayRiskScore,
        riskCategory: computed.riskCategory,
        remainingFreeTime: computed.remainingFreeTime,
        lastCalculated: computed.lastCalculated,
      };
      db.AIPrediction = db.AIPrediction.map((p) =>
        p.idPrediction === latest.idPrediction ? updated : p
      );
      writeDemoDb(db);
      return { prediction: updated, operation: "updated" };
    }

    const idPrediction = nextSequentialId(
      db.AIPrediction.map((p) => p.idPrediction),
      "PRD-",
      4
    );
    const created: AIPrediction = {
      idPrediction,
      idShipment: shipment.idShipment,
      idStatusLog: logs[0]?.idStatusLog ?? null,
      predictedETA: computed.predictedETA,
      estimatedDelayDays: computed.estimatedDelayDays,
      delayRiskScore: computed.delayRiskScore,
      riskCategory: computed.riskCategory,
      remainingFreeTime: computed.remainingFreeTime,
      lastCalculated: computed.lastCalculated,
    };
    db.AIPrediction.push(created);
    writeDemoDb(db);
    return { prediction: created, operation: "created" };
  }

  const supabase = await createSupabaseServerClient();
  const [
    { data: shipmentData, error: sErr },
    { data: logsData },
    { data: existingPreds },
  ] = await Promise.all([
    supabase
      .from("Shipment")
      .select("*")
      .eq("idShipment", targetShipmentId)
      .maybeSingle(),
    supabase
      .from("TrackingStatusLog")
      .select("*")
      .eq("idShipment", targetShipmentId)
      .order("tanggalWaktuAktual", { ascending: false }),
    supabase
      .from("AIPrediction")
      .select("*")
      .eq("idShipment", targetShipmentId)
      .order("lastCalculated", { ascending: false })
      .limit(1),
  ]);

  if (sErr) throw new Error(sErr.message);
  if (!shipmentData) {
    throw new Error(`Shipment ${targetShipmentId} tidak ditemukan.`);
  }

  const shipment = shipmentData as Shipment;
  const logs = (logsData ?? []) as TrackingStatusLog[];
  const computed = computeShipmentPrediction(shipment, logs, now);
  const latest = ((existingPreds ?? []) as AIPrediction[])[0];

  if (latest) {
    const updatePayload = {
      idStatusLog: logs[0]?.idStatusLog ?? latest.idStatusLog,
      predictedETA: computed.predictedETA,
      estimatedDelayDays: computed.estimatedDelayDays,
      delayRiskScore: computed.delayRiskScore,
      riskCategory: computed.riskCategory,
      remainingFreeTime: computed.remainingFreeTime,
      lastCalculated: computed.lastCalculated,
    };
    const { data: updatedRow, error: updErr } = await supabase
      .from("AIPrediction")
      .update(updatePayload)
      .eq("idPrediction", latest.idPrediction)
      .select("*")
      .single();

    if (updErr) throw new Error(updErr.message);
    return { prediction: updatedRow as AIPrediction, operation: "updated" };
  }

  const [created] = await recalculateAIPredictions(targetShipmentId);
  return { prediction: created, operation: "created" };
}
