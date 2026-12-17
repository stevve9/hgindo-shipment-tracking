"use client";

import { Check, Copy, Download, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { CopyIdButton } from "@/components/CopyIdButton";
import type { ShipmentDetailData } from "@/lib/booking-repository";
import { DOCUMENT_TYPES, MAX_DOCUMENT_SIZE_BYTES } from "@/lib/constants";
import {
  formatShortDate,
  formatShortDateTime,
  getRiskTagClass,
  getShipmentStatusTagClass,
} from "@/lib/format";
import type {
  EmailLog,
  OverseasAgent,
  Shipment,
  ShippingDocument,
} from "@/types/database";

interface BookingDetailClientProps {
  initialDetail: ShipmentDetailData;
  overseasAgents: OverseasAgent[];
  initialConfirmationPreview: { subject: string; body: string } | null;
  trackingUrl: string;
  justCreated?: boolean;
}

export function BookingDetailClient({
  initialDetail,
  overseasAgents,
  initialConfirmationPreview,
  trackingUrl,
  justCreated,
}: BookingDetailClientProps) {
  const [shipment, setShipment] = useState<Shipment>(initialDetail.shipment);
  const [documents, setDocuments] = useState<ShippingDocument[]>(
    initialDetail.documents
  );
  const [assignedAgent, setAssignedAgent] = useState<OverseasAgent | null>(
    initialDetail.overseasAgent
  );
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>(
    initialDetail.emailLogs
  );

  // UC-04: Upload dokumen
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [jenisDokumen, setJenisDokumen] = useState<string>(
    initialDetail.shipment.moda === "AIR" ? "Air Waybill" : "Bill of Lading"
  );
  const [docNumberInput, setDocNumberInput] = useState(
    initialDetail.shipment.moda === "AIR"
      ? initialDetail.shipment.nomorAWB ?? ""
      : initialDetail.shipment.nomorBL ?? ""
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // UC-05: Penugasan agen luar negeri
  const [selectedAgentId, setSelectedAgentId] = useState(
    initialDetail.shipment.idAgent ?? ""
  );
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);

  // UC-07: Konfirmasi booking
  const [sendingConfirm, setSendingConfirm] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmSuccess, setConfirmSuccess] = useState<string | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);

  const { customer, agentHGIndo, latestPrediction } = initialDetail;

  async function handleCopyTrackingLink() {
    if (!trackingUrl) return;
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Abaikan bila clipboard API dibatasi browser
    }
  }

  function validatePickedFile(file: File | null): string | null {
    if (!file) return "Pilih berkas dokumen terlebih dahulu.";
    const lower = file.name.toLowerCase();
    const okExt =
      lower.endsWith(".pdf") ||
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg");
    if (!okExt) {
      return "Format berkas tidak sesuai. Hanya file PDF atau JPG yang diperbolehkan.";
    }
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      return "Ukuran berkas melebihi batas maksimal 10 MB.";
    }
    return null;
  }

  function handleFileChange(file: File | null) {
    setUploadError(null);
    setUploadSuccess(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const err = validatePickedFile(file);
    if (err) {
      setUploadError(err);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  async function handleUploadDocument(e: React.FormEvent) {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);

    const err = validatePickedFile(selectedFile);
    if (err || !selectedFile) {
      setUploadError(err || "Berkas belum dipilih.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("jenisDokumen", jenisDokumen);
      if (docNumberInput.trim()) {
        if (shipment.moda === "AIR") {
          fd.append("nomorAWB", docNumberInput.trim());
        } else {
          fd.append("nomorBL", docNumberInput.trim());
        }
      }

      const res = await fetch(
        `/api/bookings/${encodeURIComponent(shipment.idShipment)}/documents`,
        {
          method: "POST",
          body: fd,
        }
      );

      const body = (await res.json()) as {
        data?: { document: ShippingDocument; shipment: Shipment };
        error?: string;
      };

      if (!res.ok || !body.data) {
        setUploadError(body.error || "Gagal mengunggah dokumen.");
        return;
      }

      setDocuments((prev) => [body.data!.document, ...prev]);
      setShipment(body.data.shipment);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploadSuccess(
        `Dokumen ${body.data.document.namaFile} berhasil diunggah dan ditautkan.`
      );
    } catch {
      setUploadError("Terjadi gangguan koneksi saat mengunggah dokumen.");
    } finally {
      setUploading(false);
    }
  }

  async function handleAssignAgent(e: React.FormEvent) {
    e.preventDefault();
    setAssignError(null);
    setAssignSuccess(null);

    if (!selectedAgentId) {
      setAssignError("Agen mitra belum dipilih.");
      return;
    }

    setAssigning(true);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(shipment.idShipment)}/assign-agent`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idAgent: selectedAgentId }),
        }
      );

      const body = (await res.json()) as {
        data?: { shipment: Shipment; overseasAgent: OverseasAgent };
        error?: string;
      };

      if (!res.ok || !body.data) {
        setAssignError(body.error || "Gagal menyimpan penugasan agen.");
        return;
      }

      setShipment(body.data.shipment);
      setAssignedAgent(body.data.overseasAgent);
      setAssignSuccess(
        `Agen ${body.data.overseasAgent.nameAgent} (${body.data.overseasAgent.idAgent}) berhasil ditugaskan.`
      );
    } catch {
      setAssignError("Terjadi gangguan koneksi saat menugaskan agen.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleSendConfirmation() {
    setConfirmError(null);
    setConfirmSuccess(null);
    setSendingConfirm(true);

    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(shipment.idShipment)}/confirm`,
        { method: "POST" }
      );

      const body = (await res.json()) as {
        ok?: boolean;
        provider?: string;
        data?: { emailLog: EmailLog; shipment: Shipment };
        error?: string;
      };

      if (body.data?.emailLog) {
        setEmailLogs((prev) => [body.data!.emailLog, ...prev]);
      }
      if (body.data?.shipment) {
        setShipment(body.data.shipment);
      }

      if (!res.ok) {
        setConfirmError(body.error || "Gagal mengirim email konfirmasi.");
        return;
      }

      const modeNote =
        body.provider === "gmail"
          ? "via Gmail"
          : body.provider === "resend"
          ? "via Resend"
          : "(simulasi lokal)";
      setConfirmSuccess(
        `Email konfirmasi berhasil dikirim ke ${customer?.email} ${modeNote}. Status shipment: ${body.data?.shipment.statusTerakhir}.`
      );
    } catch {
      setConfirmError("Terjadi gangguan koneksi saat mengirim email.");
    } finally {
      setSendingConfirm(false);
    }
  }

  const routeText = shipment.transitLocation
    ? `${shipment.portOfLoading} → ${shipment.portOfDischarge}, transit ${shipment.transitLocation}`
    : `${shipment.portOfLoading} → ${shipment.portOfDischarge}`;

  const confirmSubject =
    initialConfirmationPreview?.subject ??
    `[HGINDO] Konfirmasi Booking ${shipment.idShipment}`;
  const confirmBody =
    initialConfirmationPreview?.body ??
    `Yth. ${customer?.nama ?? "Customer"},\nBooking Anda telah kami konfirmasi.`;

  return (
    <div>
      <div className="top">
        <div>
          <div className="row" style={{ gap: "10px", alignItems: "center" }}>
            <h1 className="mono" style={{ margin: 0 }}>
              {shipment.idShipment}
            </h1>
            <CopyIdButton value={shipment.idShipment} showText />
          </div>
          <p className="sub">
            {customer?.nama ?? shipment.idCustomer} · dibuat{" "}
            {formatShortDate(shipment.tanggalBooking)} oleh{" "}
            {agentHGIndo?.namaHGIndo ?? shipment.idAgentHGIndo}
          </p>
        </div>
        <div className="row">
          <Link
            className="btn"
            href={`/status/update?shipment=${encodeURIComponent(
              shipment.idShipment
            )}`}
          >
            Update status
          </Link>
          <a className="btn" href="#konfirmasi">
            Kirim konfirmasi booking
          </a>
          <Link
            className="btn p"
            href={`/status/pre-alert?shipment=${encodeURIComponent(
              shipment.idShipment
            )}`}
          >
            Kirim pre-alert
          </Link>
        </div>
      </div>

      {justCreated && (
        <div className="alert s" style={{ marginBottom: "20px" }}>
          Booking <b>{shipment.idShipment}</b> berhasil dibuat dengan status
          awal <b>Booking Dibuat</b>. Anda dapat mengunggah dokumen, menugaskan
          agen luar negeri, dan mengirim email konfirmasi di bawah ini.
        </div>
      )}

      <div className="split">
        <div>
          <dl className="kv">
            <dt>Status</dt>
            <dd>
              <span
                className={getShipmentStatusTagClass(shipment.statusTerakhir)}
              >
                {shipment.statusTerakhir}
              </span>
            </dd>
            <dt>Nomor AWB</dt>
            <dd className="mono">{shipment.nomorAWB || "—"}</dd>
            <dt>Nomor BL</dt>
            <dd className="mono">{shipment.nomorBL || "—"}</dd>
            <dt>Moda · Carrier</dt>
            <dd>
              {shipment.moda} · {shipment.carrierName}
            </dd>
            <dt>Rute</dt>
            <dd>{routeText}</dd>
            <dt>Free time</dt>
            <dd>{shipment.freeTimeDays} hari</dd>
          </dl>

          <h2 id="dokumen">Dokumen pengiriman</h2>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Jenis</th>
                  <th>File</th>
                  <th>Diunggah</th>
                  <th style={{ textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {documents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="mu">
                      Belum ada dokumen yang diunggah.
                    </td>
                  </tr>
                ) : (
                  documents.map((doc) => (
                    <tr key={doc.idDocument}>
                      <td>{doc.jenisDokumen}</td>
                      <td className="mono">{doc.namaFile}</td>
                      <td className="mu">
                        {formatShortDate(doc.tanggalUpload)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <a
                          className="btn sm-btn"
                          href={`/api/documents/${encodeURIComponent(
                            doc.idDocument
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Download
                            size={13}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Unduh
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleUploadDocument} style={{ marginTop: "12px" }}>
            {uploadError && <div className="alert">{uploadError}</div>}
            {uploadSuccess && <div className="alert s">{uploadSuccess}</div>}

            <div
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0] ?? null;
                handleFileChange(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{ cursor: "pointer" }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                style={{ display: "none" }}
                onChange={(e) =>
                  handleFileChange(e.target.files?.[0] ?? null)
                }
              />
              {selectedFile ? (
                <span>
                  Berkas terpilih: <b>{selectedFile.name}</b> (
                  {(selectedFile.size / 1024).toFixed(1)} KB)
                </span>
              ) : (
                <>
                  Tarik file ke sini atau <u>pilih file</u>
                  <br />
                  <small>PDF atau JPG, maks. 10 MB</small>
                </>
              )}
            </div>

            <div className="row" style={{ marginTop: "10px" }}>
              <select
                style={{ width: "auto" }}
                value={jenisDokumen}
                onChange={(e) => setJenisDokumen(e.target.value)}
                aria-label="Jenis dokumen"
              >
                {DOCUMENT_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>

              <input
                type="text"
                style={{ flex: 1, minWidth: "180px" }}
                value={docNumberInput}
                onChange={(e) => setDocNumberInput(e.target.value)}
                placeholder={
                  shipment.moda === "AIR"
                    ? "Nomor AWB (opsional, otomatis ditautkan)"
                    : "Nomor BL (opsional, otomatis ditautkan)"
                }
              />

              <button type="submit" className="btn p" disabled={uploading}>
                {uploading ? "Mengunggah..." : "Unggah"}
              </button>
            </div>
          </form>

          <h2 id="konfirmasi">Konfirmasi booking</h2>
          {confirmError && <div className="alert">{confirmError}</div>}
          {confirmSuccess && <div className="alert s">{confirmSuccess}</div>}

          <div className="mail-card">
            <div className="mail-head">
              <span className="mail-head-label">Kepada</span>
              <span>{customer?.email ?? "—"}</span>
              <span className="mail-head-label">Subjek</span>
              <b>{confirmSubject}</b>
            </div>
            <div className="mail-body">{confirmBody}</div>
          </div>

          <div className="row" style={{ marginTop: "12px" }}>
            <button
              type="button"
              className="btn p"
              onClick={handleSendConfirmation}
              disabled={sendingConfirm}
            >
              {sendingConfirm
                ? "Mengirim..."
                : shipment.statusTerakhir === "Booking Dibuat"
                ? "Kirim email konfirmasi"
                : "Kirim ulang konfirmasi"}
            </button>
            {shipment.statusTerakhir !== "Booking Dibuat" && (
              <span className="hint" style={{ margin: 0 }}>
                Status saat ini sudah <b>{shipment.statusTerakhir}</b>.
              </span>
            )}
          </div>

          {emailLogs.length > 0 && (
            <>
              <h2>Riwayat email shipment ini</h2>
              <ul className="tl">
                {emailLogs.slice(0, 4).map((log) => (
                  <li
                    key={log.idEmailLog}
                    className={log.deliveryStatus === "Terkirim" ? "d" : "e"}
                  >
                    <b
                      className={
                        log.deliveryStatus === "Terkirim" ? "ok" : "er"
                      }
                    >
                      {log.deliveryStatus}
                    </b>
                    <small>
                      {log.recipientEmail} ·{" "}
                      {formatShortDateTime(log.sentTimestamp)}
                      {log.errorMessage ? ` · ${log.errorMessage}` : ""}
                    </small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="pane">
          <h2 id="assign-agen" style={{ marginTop: 0 }}>Agen luar negeri</h2>
          {assignedAgent ? (
            <p style={{ margin: "0 0 12px" }}>
              <b>{assignedAgent.nameAgent}</b>
              <br />
              <span className="mu">
                {assignedAgent.namaPerusahaan} · {assignedAgent.negara}
              </span>
              <br />
              <span className="hint">{assignedAgent.email}</span>
            </p>
          ) : (
            <p className="mu" style={{ margin: "0 0 12px" }}>
              Belum ada agen luar negeri yang ditugaskan.
            </p>
          )}

          {assignError && <div className="alert">{assignError}</div>}
          {assignSuccess && <div className="alert s">{assignSuccess}</div>}

          <form onSubmit={handleAssignAgent}>
            <div className="f">
              <label htmlFor="assign-agent">
                {assignedAgent ? "Ganti agen" : "Pilih agen mitra"}
              </label>
              <select
                id="assign-agent"
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
              >
                <option value="">— Pilih agen luar negeri —</option>
                {overseasAgents.map((oa) => (
                  <option key={oa.idAgent} value={oa.idAgent}>
                    {oa.idAgent} · {oa.nameAgent} ({oa.negara})
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn" disabled={assigning}>
              {assigning ? "Menyimpan..." : "Tugaskan"}
            </button>
          </form>

          <h2>Prediksi AI</h2>
          {latestPrediction ? (
            <dl className="kv" style={{ gridTemplateColumns: "110px 1fr" }}>
              <dt>ETA prediksi</dt>
              <dd>{formatShortDate(latestPrediction.predictedETA)}</dd>
              <dt>Delay</dt>
              <dd>{latestPrediction.estimatedDelayDays} hari</dd>
              <dt>Skor risiko</dt>
              <dd>
                {Number(latestPrediction.delayRiskScore)
                  .toFixed(2)
                  .replace(".", ",")}{" "}
                ·{" "}
                <span className={getRiskTagClass(latestPrediction.riskCategory)}>
                  {latestPrediction.riskCategory}
                </span>
              </dd>
              <dt>Free time sisa</dt>
              <dd>
                <b
                  className={
                    latestPrediction.remainingFreeTime <= 1
                      ? "er"
                      : latestPrediction.remainingFreeTime === 2
                      ? "wr"
                      : undefined
                  }
                >
                  {latestPrediction.remainingFreeTime} hari
                </b>
              </dd>
            </dl>
          ) : (
            <p className="mu">Belum ada hasil prediksi AI.</p>
          )}

          <h2>Tautan Tracking Customer</h2>
          <div className="track-url-box mono" title={trackingUrl}>
            {trackingUrl}
          </div>
          <div className="row" style={{ marginTop: "10px" }}>
            <button
              type="button"
              className="btn sm-btn"
              onClick={handleCopyTrackingLink}
            >
              {copiedLink ? (
                <>
                  <Check size={13} strokeWidth={1.8} aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy size={13} strokeWidth={1.8} aria-hidden="true" />
                  Salin tautan
                </>
              )}
            </button>
            <a
              href={trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="btn sm-btn"
            >
              Buka portal
              <ExternalLink size={13} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
