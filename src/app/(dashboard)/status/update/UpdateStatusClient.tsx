"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShipmentListItem } from "@/lib/booking-repository";
import {
  getNextValidTrackingStage,
  TRACKING_STAGE_SEQUENCE,
} from "@/lib/constants";
import {
  extractPortCode,
  formatShortDate,
  formatShortDateTime,
  getRiskTagClass,
  getShipmentStatusTagClass,
} from "@/lib/format";
import type {
  AIPrediction,
  Shipment,
  TrackingStage,
  TrackingStatusLog,
} from "@/types/database";

interface UpdateStatusClientProps {
  initialItems: ShipmentListItem[];
  initialLogs: TrackingStatusLog[];
  defaultShipmentId?: string;
  currentAgentName: string;
}

function getLocalDatetimeInputValue(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60 * 1000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

/**
 * Menyarankan lokasi aktual yang paling tepat sesuai tahapan status.
 */
function suggestLocationForStage(
  shipment: Shipment | undefined,
  stage: TrackingStage | null
): string {
  if (!shipment || !stage) return "";
  if (stage === "Received" || stage === "Departure") {
    return shipment.portOfLoading;
  }
  if (stage === "Transit") {
    return shipment.transitLocation || "";
  }
  return shipment.portOfDischarge;
}

export function UpdateStatusClient({
  initialItems,
  initialLogs,
  defaultShipmentId,
  currentAgentName,
}: UpdateStatusClientProps) {
  const [items, setItems] = useState<ShipmentListItem[]>(initialItems);
  const [logs, setLogs] = useState<TrackingStatusLog[]>(initialLogs);

  const initialItem =
    items.find((i) => i.shipment.idShipment === defaultShipmentId) ??
    items.find((i) => i.shipment.statusTerakhir !== "Landing") ??
    items[0] ??
    null;

  const initialSelectedId = initialItem?.shipment.idShipment ?? "";
  const initialNextStage = initialItem
    ? getNextValidTrackingStage(initialItem.shipment.statusTerakhir)
    : null;

  const [selectedId, setSelectedId] = useState(initialSelectedId);

  const selectedItem = useMemo(
    () => items.find((i) => i.shipment.idShipment === selectedId) ?? null,
    [items, selectedId]
  );

  const expectedNext = selectedItem
    ? getNextValidTrackingStage(selectedItem.shipment.statusTerakhir)
    : null;

  const [tahapanStatus, setTahapanStatus] = useState<TrackingStage>(
    initialNextStage ?? "Landing"
  );
  const [lokasiAktual, setLokasiAktual] = useState(
    suggestLocationForStage(initialItem?.shipment, initialNextStage)
  );
  const [tanggalWaktuAktual, setTanggalWaktuAktual] = useState(
    getLocalDatetimeInputValue
  );
  const [updatedBy, setUpdatedBy] = useState(currentAgentName);
  const [catatan, setCatatan] = useState("");
  const [autoSendPreAlert, setAutoSendPreAlert] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    shipment: Shipment;
    statusLog: TrackingStatusLog;
    prediction: AIPrediction;
    preAlert?: {
      attempted: boolean;
      delivered: boolean;
      recipientEmail?: string;
      error?: string;
      provider?: "gmail" | "resend" | "simulation";
    };
  } | null>(null);

  const selectedLogs = useMemo(
    () =>
      logs
        .filter((l) => l.idShipment === selectedId)
        .sort(
          (a, b) =>
            new Date(b.tanggalWaktuAktual).getTime() -
            new Date(a.tanggalWaktuAktual).getTime()
        ),
    [logs, selectedId]
  );

  function handleSelectShipment(nextId: string) {
    setSelectedId(nextId);
    setError(null);
    setSavedResult(null);

    const found = items.find((i) => i.shipment.idShipment === nextId);
    if (found) {
      const next = getNextValidTrackingStage(found.shipment.statusTerakhir);
      setTahapanStatus(next ?? "Landing");
      setLokasiAktual(suggestLocationForStage(found.shipment, next));
      setCatatan("");
    }
  }

  function handleStageChange(nextStage: TrackingStage) {
    setTahapanStatus(nextStage);
    if (selectedItem) {
      setLokasiAktual(suggestLocationForStage(selectedItem.shipment, nextStage));
    }
  }

  function handleReset() {
    setError(null);
    setSavedResult(null);
    setCatatan("");
    setTanggalWaktuAktual(getLocalDatetimeInputValue());
    if (expectedNext && selectedItem) {
      setTahapanStatus(expectedNext);
      setLokasiAktual(
        suggestLocationForStage(selectedItem.shipment, expectedNext)
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedResult(null);

    if (!selectedItem) {
      setError("Shipment wajib dipilih.");
      return;
    }

    if (!expectedNext) {
      setError(
        "Shipment ini sudah berstatus Landing dan tidak dapat diperbarui lagi."
      );
      return;
    }

    if (tahapanStatus !== expectedNext) {
      setError(
        `Urutan status tidak valid atau data kosong. Tahapan berikutnya setelah "${selectedItem.shipment.statusTerakhir}" adalah "${expectedNext}".`
      );
      return;
    }

    if (!tanggalWaktuAktual || !lokasiAktual.trim()) {
      setError("Tanggal/waktu aktual dan lokasi aktual wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/status/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idShipment: selectedId,
          tahapanStatus,
          lokasiAktual: lokasiAktual.trim(),
          tanggalWaktuAktual,
          catatan: catatan.trim() || null,
          updatedBy: updatedBy.trim(),
          autoSendPreAlert,
        }),
      });

      const body = (await res.json()) as {
        data?: {
          shipment: Shipment;
          statusLog: TrackingStatusLog;
          prediction: AIPrediction;
          preAlert?: {
            attempted: boolean;
            delivered: boolean;
            recipientEmail?: string;
            error?: string;
            provider?: "gmail" | "resend" | "simulation";
          };
        };
        error?: string;
      };

      if (!res.ok || !body.data) {
        setError(body.error || "Gagal menyimpan pembaruan status.");
        return;
      }

      const { shipment, statusLog, prediction } = body.data;
      setItems((prev) =>
        prev.map((item) =>
          item.shipment.idShipment === shipment.idShipment
            ? { ...item, shipment, latestPrediction: prediction }
            : item
        )
      );
      setLogs((prev) => [statusLog, ...prev]);
      setSavedResult(body.data);
      setCatatan("");

      const following = getNextValidTrackingStage(shipment.statusTerakhir);
      if (following) {
        setTahapanStatus(following);
        setLokasiAktual(suggestLocationForStage(shipment, following));
      }
    } catch {
      setError("Terjadi gangguan koneksi saat menyimpan status.");
    } finally {
      setSaving(false);
    }
  }

  const sequenceMismatch =
    Boolean(selectedItem) &&
    expectedNext !== null &&
    tahapanStatus !== expectedNext;

  const currentStageIndex = selectedItem
    ? TRACKING_STAGE_SEQUENCE.indexOf(
        selectedItem.shipment
          .statusTerakhir as (typeof TRACKING_STAGE_SEQUENCE)[number]
      )
    : -1;

  const compactRoute = selectedItem
    ? selectedItem.shipment.transitLocation
      ? `${extractPortCode(selectedItem.shipment.portOfLoading)} → ${extractPortCode(
          selectedItem.shipment.transitLocation
        )} → ${extractPortCode(selectedItem.shipment.portOfDischarge)}`
      : `${extractPortCode(selectedItem.shipment.portOfLoading)} → ${extractPortCode(
          selectedItem.shipment.portOfDischarge
        )}`
    : "";

  return (
    <div>
      <div className="top">
        <div>
          <h1>Update Status Shipment</h1>
          <p className="sub">
            Tambahkan tahapan baru ke riwayat. Urutan status harus berurutan
            (Received → Departure → Transit → Landing).
          </p>
        </div>
        <div className="row" />
      </div>

      <div className="split">
        <div>
          <form onSubmit={handleSubmit} noValidate>
            <div className="f">
              <label htmlFor="upd-shipment">Shipment</label>
              <select
                id="upd-shipment"
                value={selectedId}
                onChange={(e) => handleSelectShipment(e.target.value)}
              >
                {items.map((item) => (
                  <option
                    key={item.shipment.idShipment}
                    value={item.shipment.idShipment}
                  >
                    {item.shipment.idShipment} ·{" "}
                    {item.customer?.nama ?? item.shipment.idCustomer} (
                    {item.shipment.statusTerakhir})
                  </option>
                ))}
              </select>
            </div>

            {selectedItem && (
              <p className="mu" style={{ marginTop: "-6px" }}>
                Status saat ini:{" "}
                <span
                  className={getShipmentStatusTagClass(
                    selectedItem.shipment.statusTerakhir
                  )}
                >
                  {selectedItem.shipment.statusTerakhir}
                </span>
                {expectedNext ? (
                  <span style={{ marginLeft: "8px" }}>
                    · Tahap berikutnya yang sah: <b>{expectedNext}</b>
                  </span>
                ) : (
                  <span style={{ marginLeft: "8px" }}>
                    · Pengiriman sudah selesai (Landing).
                  </span>
                )}
              </p>
            )}

            {error && <div className="alert">{error}</div>}

            <div className="g2">
              <div className="f">
                <label htmlFor="upd-stage">
                  Tahapan status<span className="req">*</span>
                </label>
                <select
                  id="upd-stage"
                  value={tahapanStatus}
                  onChange={(e) =>
                    handleStageChange(e.target.value as TrackingStage)
                  }
                  disabled={!expectedNext}
                >
                  {TRACKING_STAGE_SEQUENCE.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </div>

              <div className="f">
                <label htmlFor="upd-loc">
                  Lokasi aktual<span className="req">*</span>
                </label>
                <input
                  id="upd-loc"
                  type="text"
                  value={lokasiAktual}
                  onChange={(e) => setLokasiAktual(e.target.value)}
                  placeholder="Contoh: Tanjung Priok, Jakarta (IDJKT)"
                  disabled={!expectedNext}
                />
              </div>

              <div className="f">
                <label htmlFor="upd-time">
                  Tanggal &amp; waktu aktual<span className="req">*</span>
                </label>
                <input
                  id="upd-time"
                  type="datetime-local"
                  value={tanggalWaktuAktual}
                  onChange={(e) => setTanggalWaktuAktual(e.target.value)}
                  disabled={!expectedNext}
                />
              </div>

              <div className="f">
                <label htmlFor="upd-by">
                  Diperbarui oleh<span className="req">*</span>
                </label>
                <input
                  id="upd-by"
                  type="text"
                  value={updatedBy}
                  onChange={(e) => setUpdatedBy(e.target.value)}
                  disabled={!expectedNext}
                />
              </div>
            </div>

            <div className="f">
              <div className="field-head">
                <label htmlFor="upd-note">Catatan</label>
                <span className="opt-tag">Opsional</span>
              </div>
              <textarea
                id="upd-note"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan kondisi kargo atau jadwal kapal/pesawat"
                disabled={!expectedNext}
              />
            </div>

            {selectedItem && expectedNext && (
              <label
                htmlFor="upd-auto-prealert"
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  padding: "12px 14px",
                  marginBottom: "16px",
                  border: "1px solid var(--bd)",
                  borderRadius: "8px",
                  background: "var(--s)",
                  cursor: "pointer",
                  userSelect: "none",
                }}
              >
                <input
                  id="upd-auto-prealert"
                  type="checkbox"
                  checked={autoSendPreAlert}
                  onChange={(e) => setAutoSendPreAlert(e.target.checked)}
                  style={{
                    width: "16px",
                    height: "16px",
                    marginTop: "2px",
                    flexShrink: 0,
                    accentColor: "var(--ac)",
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    className="row"
                    style={{
                      justifyContent: "space-between",
                      gap: "8px",
                      marginBottom: "4px",
                    }}
                  >
                    <span style={{ fontSize: "13px", fontWeight: 600 }}>
                      Otomatis kirim email Pre-Alert ke Customer
                    </span>
                    <span className={autoSendPreAlert ? "tag ok" : "tag"}>
                      {autoSendPreAlert ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <div
                    className="mu"
                    style={{
                      fontSize: "12.5px",
                      lineHeight: 1.5,
                      opacity: autoSendPreAlert ? 1 : 0.65,
                    }}
                  >
                    Penerima:{" "}
                    <span className="mono" style={{ color: "var(--t)" }}>
                      {selectedItem.customer?.email || "—"}
                    </span>{" "}
                    · Tahap: <b style={{ color: "var(--t)" }}>{tahapanStatus}</b>{" "}
                    + tautan tracking publik.
                  </div>
                </div>
              </label>
            )}

            <div className="row">
              <button
                type="submit"
                className="btn p"
                disabled={saving || !expectedNext}
              >
                {saving
                  ? autoSendPreAlert
                    ? "Menyimpan & mengirim..."
                    : "Menyimpan..."
                  : autoSendPreAlert
                    ? "Simpan status & kirim Pre-Alert"
                    : "Simpan status"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleReset}
                disabled={saving}
              >
                Batal
              </button>
            </div>
          </form>

          {savedResult && (
            <div style={{ marginTop: "16px" }}>
              <div className="alert s">
                Status <b>{savedResult.shipment.idShipment}</b> diperbarui ke{" "}
                <b>{savedResult.statusLog.tahapanStatus}</b> dan prediksi AI
                dihitung ulang (ETA:{" "}
                {formatShortDate(savedResult.prediction.predictedETA)}, Risiko:{" "}
                <span
                  className={getRiskTagClass(
                    savedResult.prediction.riskCategory
                  )}
                >
                  {savedResult.prediction.riskCategory}
                </span>
                ).
                {savedResult.preAlert?.attempted &&
                  savedResult.preAlert.delivered && (
                    <>
                      {" "}
                      Email Pre-Alert otomatis terkirim ke{" "}
                      <span className="mono">
                        {savedResult.preAlert.recipientEmail}
                      </span>
                      .{" "}
                      <Link href="/email/logs">
                        Lihat Email Delivery Logs →
                      </Link>
                    </>
                  )}
                {!savedResult.preAlert?.attempted && (
                  <>
                    {" "}
                    <Link
                      href={`/status/pre-alert?shipment=${encodeURIComponent(
                        savedResult.shipment.idShipment
                      )}&stage=${encodeURIComponent(
                        savedResult.statusLog.tahapanStatus
                      )}`}
                    >
                      Kirim pre-alert ke customer →
                    </Link>
                  </>
                )}
              </div>

              {savedResult.preAlert?.attempted &&
                !savedResult.preAlert.delivered && (
                  <div className="alert" style={{ marginTop: "8px" }}>
                    Status berhasil disimpan, namun pengiriman email Pre-Alert
                    otomatis gagal ({savedResult.preAlert.error}).{" "}
                    <Link href="/email/logs">
                      Kirim ulang di Email Delivery Logs →
                    </Link>
                  </div>
                )}
            </div>
          )}
        </div>

        <div className="pane">
          {selectedItem && (
            <div
              style={{
                paddingBottom: "16px",
                marginBottom: "18px",
                borderBottom: "1px solid var(--bd)",
              }}
            >
              <div
                className="row"
                style={{ justifyContent: "space-between", marginBottom: "4px" }}
              >
                <h2 style={{ margin: 0 }}>Rute &amp; Progres</h2>
                <span className="mono mu">
                  {selectedItem.shipment.moda} ·{" "}
                  {selectedItem.shipment.carrierName}
                </span>
              </div>
              <p className="mu" style={{ margin: "0 0 10px", fontSize: "13px" }}>
                {compactRoute}
              </p>
              <div
                className="track-stepper"
                style={{ marginTop: "8px", gap: "8px" }}
                aria-label="Progres tahapan status"
              >
                {TRACKING_STAGE_SEQUENCE.map((stage, idx) => {
                  const isReached = currentStageIndex >= idx;
                  const isCurrent = currentStageIndex === idx;
                  const isNext = stage === expectedNext;
                  let barClass = "track-step-bar";
                  if (isCurrent) {
                    barClass +=
                      stage === "Landing"
                        ? " done-final"
                        : stage === "Transit"
                        ? " active"
                        : " done";
                  } else if (isReached) {
                    barClass += " done";
                  }

                  return (
                    <div key={stage}>
                      <div className={barClass} />
                      <div
                        className={
                          isCurrent
                            ? "track-step-label current"
                            : isReached
                            ? "track-step-label reached"
                            : "track-step-label"
                        }
                        style={
                          isNext
                            ? { color: "var(--ac)", fontWeight: 600 }
                            : undefined
                        }
                      >
                        {stage}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <h2 style={{ marginTop: 0 }}>Riwayat</h2>

          {selectedLogs.length === 0 ? (
            <p className="mu">
              Belum ada riwayat tracking untuk shipment ini (status masih pada
              tahap booking).
            </p>
          ) : (
            <ul className="tl">
              {selectedLogs.map((log, index) => (
                <li key={log.idStatusLog} className={index === 0 ? "c" : "d"}>
                  <b>{log.tahapanStatus}</b>
                  <small>
                    {log.lokasiAktual} ·{" "}
                    {formatShortDateTime(log.tanggalWaktuAktual)}
                    {log.catatan ? ` · ${log.catatan}` : ""}
                  </small>
                </li>
              ))}
            </ul>
          )}

          {!expectedNext && selectedItem && (
            <div className="alert w">
              Shipment ini sudah mencapai status <b>Landing</b>. Sesuai aturan
              sistem, status tidak dapat diperbarui lagi.
            </div>
          )}

          {sequenceMismatch && selectedItem && (
            <div className="alert">
              Urutan status tidak valid. Tahapan berikutnya setelah &ldquo;
              {selectedItem.shipment.statusTerakhir}&rdquo; adalah &ldquo;
              {expectedNext}&rdquo;.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
