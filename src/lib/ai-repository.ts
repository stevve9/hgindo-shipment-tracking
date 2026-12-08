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
  standardETA: string;
}

export async function listShipmentsWithPredictions(): Promise<
  ShipmentPredictionView[]
> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const custMap = new Map(db.Customer.map((c) => [c.idCustomer, c]));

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
        customer: custMap.get(shipment.idCustomer) ?? null,
        prediction: latestPredMap.get(shipment.idShipment) ?? null,
        standardETA: calculateStandardETA(shipment).toISOString(),
      }));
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
  const latestPredMap = new Map<string, AIPrediction>();
  for (const p of (pRes.data ?? []) as AIPrediction[]) {
    if (!latestPredMap.has(p.idShipment)) {
      latestPredMap.set(p.idShipment, p);
    }
  }

  return ((sRes.data ?? []) as Shipment[]).map((shipment) => ({
    shipment,
    customer: custMap.get(shipment.idCustomer) ?? null,
    prediction: latestPredMap.get(shipment.idShipment) ?? null,
    standardETA: calculateStandardETA(shipment).toISOString(),
  }));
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
