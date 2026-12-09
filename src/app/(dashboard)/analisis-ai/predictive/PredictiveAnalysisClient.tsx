"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShipmentPredictionView } from "@/lib/ai-repository";
import {
  formatShortDate,
  formatShortDateTime,
  formatShortRoute,
  getRiskTagClass,
} from "@/lib/format";
import type { AIPrediction } from "@/types/database";

interface PredictiveAnalysisClientProps {
  initialItems: ShipmentPredictionView[];
}

export function PredictiveAnalysisClient({
  initialItems,
}: PredictiveAnalysisClientProps) {
  const [items, setItems] = useState<ShipmentPredictionView[]>(initialItems);
  const [selectedId, setSelectedId] = useState<string>(
    initialItems[0]?.shipment.idShipment ?? ""
  );
  const [calculating, setCalculating] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selected = useMemo(
    () => items.find((i) => i.shipment.idShipment === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  async function handleRecalculate(simulateFailure = false) {
    setCalculating(true);
    setFallbackMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch("/api/ai/recalculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idShipment: selectedId || undefined,
          simulateFailure,
        }),
      });

      const body = (await res.json()) as {
        data?: AIPrediction[];
        error?: string;
        fallback?: boolean;
      };

      if (!res.ok || body.fallback) {
        setFallbackMode(true);
        setFallbackMessage(
          body.error ||
            "Layanan AI sedang tidak tersedia. Layar menampilkan estimasi jadwal standar."
        );
        return;
      }

      const updatedMap = new Map(
        (body.data ?? []).map((p) => [p.idShipment, p])
      );
      setItems((prev) =>
        prev.map((item) => {
          const updatedPred = updatedMap.get(item.shipment.idShipment);
          return updatedPred ? { ...item, prediction: updatedPred } : item;
        })
      );
      setFallbackMode(false);
      setSuccessMessage(
        `Prediksi AI untuk ${selectedId} berhasil dihitung ulang dan disimpan.`
      );
    } catch {
      setFallbackMode(true);
      setFallbackMessage(
        "Layanan AI sedang tidak tersedia. Layar menampilkan estimasi jadwal standar."
      );
    } finally {
      setCalculating(false);
    }
  }

  const pred = selected?.prediction ?? null;
  const showFallback = fallbackMode || !pred;

  return (
    <div>
      <div className="top">
        <div>
          <h1>AI Predictive Analysis</h1>
          <p className="sub">
            Perkiraan ETA dan risiko keterlambatan per shipment (skor 0–100: Low
            &lt; 40, Medium 40–69,99, High &ge; 70).
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => handleRecalculate(true)}
            disabled={calculating || !selected}
            title="Uji kondisi gagal UC-06 saat layanan AI bermasalah"
          >
            Simulasi AI gangguan
          </button>
          <button
            type="button"
            className="btn p"
            onClick={() => handleRecalculate(false)}
            disabled={calculating || !selected}
          >
            {calculating ? "Menghitung..." : "Hitung ulang"}
          </button>
        </div>
      </div>

      {successMessage && <div className="alert s">{successMessage}</div>}

      <div className="row" style={{ marginBottom: "20px" }}>
        <div style={{ minWidth: "300px" }}>
          <div className="f" style={{ marginBottom: 0 }}>
            <label htmlFor="ai-shipment">Shipment</label>
            <select
              id="ai-shipment"
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setSuccessMessage(null);
              }}
            >
              {items.map((item) => (
                <option
                  key={item.shipment.idShipment}
                  value={item.shipment.idShipment}
                >
                  {item.shipment.idShipment} ·{" "}
                  {formatShortRoute(
                    item.shipment.portOfLoading,
                    item.shipment.portOfDischarge
                  )}{" "}
                  ({item.shipment.statusTerakhir})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {selected && (
        <>
          <div className="meta">
            <div>
              <b>
                {showFallback
                  ? formatShortDate(selected.standardETA)
                  : formatShortDate(pred!.predictedETA)}
              </b>
              <span>
                {showFallback ? "Estimasi jadwal standar" : "ETA prediksi"}
              </span>
            </div>
            <div>
              <b>
                {showFallback
                  ? "—"
                  : pred!.estimatedDelayDays > 0
                  ? `+${pred!.estimatedDelayDays} hari`
                  : "0 hari"}
              </b>
              <span>Estimasi keterlambatan</span>
            </div>
            <div>
              <div className="row" style={{ gap: "8px", alignItems: "center" }}>
                <b>
                  {showFallback
                    ? "—"
                    : Number(pred!.delayRiskScore).toFixed(2).replace(".", ",")}
                </b>
                {!showFallback && pred && (
                  <span className={getRiskTagClass(pred.riskCategory)}>
                    {pred.riskCategory}
                  </span>
                )}
              </div>
              {!showFallback && pred && (
                <div className="risk-bar" aria-hidden="true">
                  <div
                    className={`risk-bar-fill ${
                      pred.riskCategory === "High"
                        ? "er"
                        : pred.riskCategory === "Medium"
                        ? "wr"
                        : "ok"
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, Number(pred.delayRiskScore))
                      )}%`,
                    }}
                  />
                </div>
              )}
              <span style={{ display: "block", marginTop: "4px" }}>
                {!showFallback && pred
                  ? "Skor risiko (0–100)"
                  : "Skor risiko · Mode standar"}
              </span>
            </div>
            <div>
              <b>
                {showFallback
                  ? `${selected.shipment.freeTimeDays} hari`
                  : `${pred!.remainingFreeTime} hari`}
              </b>
              <span>Free time sisa</span>
            </div>
          </div>

          <p className="hint">
            {!showFallback && pred
              ? `Terakhir dihitung ${formatShortDateTime(
                  pred.lastCalculated
                )} · Jadwal standar: ${formatShortDate(
                  selected.standardETA
                )} · Status: ${selected.shipment.statusTerakhir}.`
              : `Data dasar: tujuan ${selected.shipment.portOfDischarge} · free time ${selected.shipment.freeTimeDays} hari · status terakhir ${selected.shipment.statusTerakhir}.`}
          </p>

          {showFallback && (
            <div className="alert w">
              {fallbackMessage ||
                "Layanan AI sedang tidak tersedia. Layar menampilkan estimasi jadwal standar:"}{" "}
              Tujuan <b>{selected.shipment.portOfDischarge}</b>, estimasi standar{" "}
              <b>{formatShortDate(selected.standardETA)}</b>, free time{" "}
              <b>{selected.shipment.freeTimeDays} hari</b>, status terakhir{" "}
              <b>{selected.shipment.statusTerakhir}</b>.
            </div>
          )}
        </>
      )}

      <h2>Semua shipment aktif</h2>
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>Shipment</th>
              <th>Rute</th>
              <th>ETA prediksi</th>
              <th>Delay</th>
              <th>Skor</th>
              <th>Kategori</th>
              <th>Free time sisa</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const isSel = item.shipment.idShipment === selectedId;
              const p = item.prediction;
              return (
                <tr
                  key={item.shipment.idShipment}
                  className={`clickable${isSel ? " sel" : ""}`}
                  onClick={() => {
                    setSelectedId(item.shipment.idShipment);
                    setFallbackMode(false);
                    setFallbackMessage(null);
                    setSuccessMessage(null);
                  }}
                >
                  <td>
                    <Link
                      className="mono"
                      href={`/booking/${item.shipment.idShipment}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {item.shipment.idShipment}
                    </Link>
                  </td>
                  <td>
                    {formatShortRoute(
                      item.shipment.portOfLoading,
                      item.shipment.portOfDischarge
                    )}
                  </td>
                  <td>
                    {p
                      ? formatShortDate(p.predictedETA)
                      : formatShortDate(item.standardETA)}
                  </td>
                  <td>{p ? `${p.estimatedDelayDays} hari` : "—"}</td>
                  <td>
                    {p
                      ? Number(p.delayRiskScore).toFixed(2).replace(".", ",")
                      : "—"}
                  </td>
                  <td>
                    {p ? (
                      <span className={getRiskTagClass(p.riskCategory)}>
                        {p.riskCategory}
                      </span>
                    ) : (
                      <span className="tag mu">Standar</span>
                    )}
                  </td>
                  <td>
                    {(() => {
                      const rem = p
                        ? p.remainingFreeTime
                        : item.shipment.freeTimeDays;
                      if (rem <= 1) {
                        return <b className="er">{rem} hari</b>;
                      }
                      if (rem === 2) {
                        return <b className="wr">{rem} hari</b>;
                      }
                      return `${rem} hari`;
                    })()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
