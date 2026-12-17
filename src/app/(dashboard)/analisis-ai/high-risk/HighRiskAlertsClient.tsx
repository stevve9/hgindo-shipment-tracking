"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShipmentPredictionView } from "@/lib/ai-repository";
import {
  formatShortDateTime,
  getRiskTagClass,
  getShipmentStatusTagClass,
} from "@/lib/format";

interface HighRiskAlertsClientProps {
  initialItems: ShipmentPredictionView[];
}

export function HighRiskAlertsClient({
  initialItems,
}: HighRiskAlertsClientProps) {
  const [onlyCriticalFreeTime, setOnlyCriticalFreeTime] = useState(true);
  const [maxFreeTimeInput, setMaxFreeTimeInput] = useState("2");
  const [riskFilter, setRiskFilter] = useState<
    "HIGH_OR_CRITICAL" | "HIGH" | "ALL"
  >("HIGH_OR_CRITICAL");

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialItems
      .filter((i) => {
        const remaining =
          i.prediction?.remainingFreeTime ?? i.shipment.freeTimeDays;
        return remaining <= 2 || i.prediction?.riskCategory === "High";
      })
      .map((i) => i.shipment.idShipment)
  );

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Validasi kriteria filter (Kondisi gagal UC-12: Filter tidak valid)
  const parsedMaxDays = Number(maxFreeTimeInput);
  const isFilterInvalid =
    onlyCriticalFreeTime &&
    (maxFreeTimeInput.trim() === "" ||
      Number.isNaN(parsedMaxDays) ||
      !Number.isInteger(parsedMaxDays) ||
      parsedMaxDays < 0);

  const totalHighRiskCount = useMemo(
    () =>
      initialItems.filter((i) => i.prediction?.riskCategory === "High").length,
    [initialItems]
  );

  const totalCriticalCount = useMemo(
    () =>
      initialItems.filter(
        (i) => (i.prediction?.remainingFreeTime ?? i.shipment.freeTimeDays) <= 2
      ).length,
    [initialItems]
  );

  const filtered = useMemo(() => {
    if (isFilterInvalid) return [];

    return initialItems
      .filter((item) => {
        const remaining =
          item.prediction?.remainingFreeTime ?? item.shipment.freeTimeDays;
        const category = item.prediction?.riskCategory ?? "Low";

        if (riskFilter === "HIGH" && category !== "High") {
          return false;
        }
        if (
          riskFilter === "HIGH_OR_CRITICAL" &&
          category !== "High" &&
          remaining > parsedMaxDays
        ) {
          return false;
        }
        if (onlyCriticalFreeTime && remaining > parsedMaxDays) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const remA = a.prediction?.remainingFreeTime ?? a.shipment.freeTimeDays;
        const remB = b.prediction?.remainingFreeTime ?? b.shipment.freeTimeDays;
        if (remA !== remB) return remA - remB;
        return (
          (b.prediction?.delayRiskScore ?? 0) -
          (a.prediction?.delayRiskScore ?? 0)
        );
      });
  }, [
    initialItems,
    onlyCriticalFreeTime,
    parsedMaxDays,
    isFilterInvalid,
    riskFilter,
  ]);

  const visibleIds = useMemo(
    () => filtered.map((f) => f.shipment.idShipment),
    [filtered]
  );

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  function toggleRow(idShipment: string) {
    setSelectedIds((prev) =>
      prev.includes(idShipment)
        ? prev.filter((id) => id !== idShipment)
        : [...prev, idShipment]
    );
  }

  const visibleSelectedIds = selectedIds.filter((id) =>
    visibleIds.includes(id)
  );

  async function handleSendAlerts() {
    setError(null);
    setSuccess(null);

    if (visibleSelectedIds.length === 0) {
      setError("Pilih minimal satu shipment untuk dikirim peringatan.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/ai/send-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idShipments: visibleSelectedIds }),
      });

      const body = (await res.json()) as {
        data?: { total: number; sentCount: number; failedCount: number };
        error?: string;
      };

      if (!res.ok || !body.data) {
        setError(body.error || "Gagal mengirim peringatan ke pelanggan.");
        return;
      }

      setSuccess(
        `Peringatan demurrage selesai dikirim: ${body.data.sentCount} terkirim, ${body.data.failedCount} gagal. Riwayat tercatat di Email Delivery Logs.`
      );
    } catch {
      setError("Terjadi gangguan koneksi saat mengirim peringatan.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="top">
        <div>
          <h1>Monitor High-Risk Alerts</h1>
          <p className="sub">
            Pemantauan shipment berisiko denda demurrage tinggi. Peringatan
            dikirim via email menggunakan template <b>High-Risk Alert</b>.
          </p>
        </div>
        <div className="row">
          <Link
            href="/email/template?stage=High-Risk%20Alert"
            className="btn"
          >
            Kelola Template Alert
          </Link>
          <button
            type="button"
            className="btn p"
            disabled={sending || visibleSelectedIds.length === 0}
            onClick={handleSendAlerts}
          >
            {sending
              ? "Mengirim..."
              : `Kirim email peringatan (${visibleSelectedIds.length})`}
          </button>
        </div>
      </div>

      {error && <div className="alert">{error}</div>}
      {success && (
        <div className="alert s">
          {success} <Link href="/email/logs">Lihat Email Delivery Logs →</Link>
        </div>
      )}

      <div
        className="row"
        style={{
          marginBottom: "14px",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div className="row" style={{ gap: "12px", alignItems: "center" }}>
          <div className="row" style={{ gap: "8px", alignItems: "center" }}>
            <label
              style={{
                margin: 0,
                display: "flex",
                gap: "8px",
                alignItems: "center",
                fontWeight: 400,
              }}
            >
              <input
                type="checkbox"
                checked={onlyCriticalFreeTime}
                onChange={(e) => setOnlyCriticalFreeTime(e.target.checked)}
                style={{ width: "auto" }}
              />
              Hanya sisa free time &le;
            </label>

            <input
              type="number"
              value={maxFreeTimeInput}
              onChange={(e) => setMaxFreeTimeInput(e.target.value)}
              style={{ width: "56px", textAlign: "center" }}
              aria-label="Batas sisa free time (hari)"
              disabled={!onlyCriticalFreeTime}
            />
            <span className="mu">hari</span>
          </div>

          <select
            style={{ width: "auto" }}
            value={riskFilter}
            onChange={(e) =>
              setRiskFilter(
                e.target.value as "HIGH_OR_CRITICAL" | "HIGH" | "ALL"
              )
            }
            aria-label="Filter kategori risiko"
          >
            <option value="HIGH_OR_CRITICAL">
              High / Sisa Free Time Kritis
            </option>
            <option value="HIGH">Hanya Kategori High (&ge; 70)</option>
            <option value="ALL">Semua Kategori</option>
          </select>
        </div>

        <div className="row" style={{ fontSize: "12.5px", gap: "8px" }}>
          <span className="er" style={{ fontWeight: 500 }}>
            {totalHighRiskCount} High Risk
          </span>
          <span className="mu">·</span>
          <span className="mu">{totalCriticalCount} kritis (&le; 2 hari)</span>
        </div>
      </div>

      {isFilterInvalid && (
        <div className="alert">
          Filter tidak valid. Batas sisa free time harus berupa angka bulat 0
          atau lebih.
        </div>
      )}

      <div className="tw">
        <table>
          <thead>
            <tr>
              <th style={{ width: "36px" }}>
                {visibleIds.length > 0 ? (
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    style={{ width: "auto" }}
                    aria-label="Pilih semua shipment berisiko"
                    title="Pilih semua shipment berisiko"
                  />
                ) : null}
              </th>
              <th>Shipment</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Skor</th>
              <th>Kategori</th>
              <th>Free time sisa</th>
              <th>Dihitung</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="mu">
                  {isFilterInvalid
                    ? "Perbaiki kriteria filter untuk menampilkan daftar shipment."
                    : "Tidak ada shipment yang memenuhi kriteria peringatan saat ini."}
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const { shipment, customer, prediction } = item;
                const remaining =
                  prediction?.remainingFreeTime ?? shipment.freeTimeDays;
                const isChecked = selectedIds.includes(shipment.idShipment);

                return (
                  <tr key={shipment.idShipment}>
                    <td>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleRow(shipment.idShipment)}
                        style={{ width: "auto" }}
                        aria-label={`Pilih ${shipment.idShipment}`}
                      />
                    </td>
                    <td>
                      <Link
                        className="mono"
                        href={`/booking/${shipment.idShipment}`}
                      >
                        {shipment.idShipment}
                      </Link>
                    </td>
                    <td>{customer?.nama ?? shipment.idCustomer}</td>
                    <td>
                      <span
                        className={getShipmentStatusTagClass(
                          shipment.statusTerakhir
                        )}
                      >
                        {shipment.statusTerakhir}
                      </span>
                    </td>
                    <td>
                      {prediction
                        ? Number(prediction.delayRiskScore)
                            .toFixed(2)
                            .replace(".", ",")
                        : "—"}
                    </td>
                    <td>
                      {prediction ? (
                        <span
                          className={getRiskTagClass(prediction.riskCategory)}
                        >
                          {prediction.riskCategory}
                        </span>
                      ) : (
                        <span className="tag mu">—</span>
                      )}
                    </td>
                    <td>
                      <b className={remaining <= 1 ? "er" : "wr"}>
                        {remaining} hari
                      </b>
                    </td>
                    <td className="mu">
                      {prediction
                        ? formatShortDateTime(prediction.lastCalculated)
                        : "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Menampilkan {filtered.length} shipment berisiko sesuai filter aktif.
        Sisa free time dihitung dari freeTimeDays dikurangi jumlah hari sejak
        status Landing.
      </p>
    </div>
  );
}
