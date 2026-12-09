"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShipmentListItem } from "@/lib/booking-repository";
import { formatShortDate, formatShortDateTime } from "@/lib/format";
import type {
  EmailLog,
  EmailTemplate,
  EmailTemplateStage,
  TrackingStatusLog,
} from "@/types/database";

interface PreAlertClientProps {
  items: ShipmentListItem[];
  templates: EmailTemplate[];
  statusLogs: TrackingStatusLog[];
  initialEmailLogs: EmailLog[];
  trackingUrls: Record<string, string>;
  defaultShipmentId?: string;
  defaultStage?: string;
}

const PRE_ALERT_STAGES: EmailTemplateStage[] = [
  "Departure",
  "Transit",
  "Landing",
  "Received",
  "Booking",
];

export function PreAlertClient({
  items,
  templates,
  statusLogs,
  initialEmailLogs,
  trackingUrls,
  defaultShipmentId,
  defaultStage,
}: PreAlertClientProps) {
  const initialShipmentId =
    items.find((i) => i.shipment.idShipment === defaultShipmentId)?.shipment
      .idShipment ??
    items[0]?.shipment.idShipment ??
    "";

  const initialStage: EmailTemplateStage = PRE_ALERT_STAGES.includes(
    defaultStage as EmailTemplateStage
  )
    ? (defaultStage as EmailTemplateStage)
    : "Departure";

  const [selectedId, setSelectedId] = useState(initialShipmentId);
  const [stage, setStage] = useState<EmailTemplateStage>(initialStage);
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>(initialEmailLogs);

  const selectedItem = useMemo(
    () => items.find((i) => i.shipment.idShipment === selectedId) ?? null,
    [items, selectedId]
  );

  const [recipientEmail, setRecipientEmail] = useState(
    selectedItem?.customer?.email ?? ""
  );
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleShipmentChange(nextId: string) {
    setSelectedId(nextId);
    setError(null);
    setSuccess(null);
    setCopied(false);
    const found = items.find((i) => i.shipment.idShipment === nextId);
    setRecipientEmail(found?.customer?.email ?? "");
  }

  const currentTrackingUrl = selectedId ? trackingUrls[selectedId] || "" : "";

  // Pratinjau email otomatis dari template & data shipment (UC-09)
  const preview = useMemo(() => {
    if (!selectedItem || !selectedItem.customer) {
      return {
        subject: "",
        body: "",
        usedFallback: false,
      };
    }

    const { shipment, customer, latestPrediction } = selectedItem;
    const matchedTemplate = templates.find((t) => t.tahapanStatus === stage);
    const usedFallback = !matchedTemplate;

    const latestLog = statusLogs.find(
      (l) => l.idShipment === shipment.idShipment
    );

    const rute = shipment.transitLocation
      ? `${shipment.portOfLoading} → ${shipment.portOfDischarge} (via ${shipment.transitLocation})`
      : `${shipment.portOfLoading} → ${shipment.portOfDischarge}`;

    const nomorAwbBl =
      shipment.moda === "AIR"
        ? shipment.nomorAWB || "(Belum tersedia)"
        : shipment.nomorBL || "(Belum tersedia)";

    const eta = latestPrediction
      ? formatShortDate(latestPrediction.predictedETA)
      : "Menunggu jadwal";

    const lokasi = latestLog?.lokasiAktual || shipment.portOfLoading;

    const replacements: Record<string, string> = {
      "{{nama_customer}}": customer.nama,
      "{{nomor_booking}}": shipment.idShipment,
      "{{rute}}": rute,
      "{{eta}}": eta,
      "{{nomor_awb_bl}}": nomorAwbBl,
      "{{lokasi}}": lokasi,
    };

    let subject =
      matchedTemplate?.emailSubject ??
      `[HGINDO] Pre-Alert ${stage} · {{nomor_booking}}`;
    let body =
      matchedTemplate?.emailBody ??
      `Yth. {{nama_customer}},\n\nStatus shipment Anda ({{nomor_booking}} / {{nomor_awb_bl}}) saat ini berada pada tahap ${stage} di {{lokasi}}.\nRute: {{rute}}\nEstimasi tiba (ETA): {{eta}}.`;

    for (const [token, val] of Object.entries(replacements)) {
      subject = subject.split(token).join(val);
      body = body.split(token).join(val);
    }

    if (currentTrackingUrl) {
      body += `\n\nTautan pelacakan publik: ${currentTrackingUrl}`;
    }

    return { subject, body, usedFallback };
  }, [selectedItem, stage, templates, statusLogs, currentTrackingUrl]);

  const recentLogs = useMemo(
    () =>
      emailLogs
        .filter((l) => l.idShipment === selectedId)
        .sort(
          (a, b) =>
            new Date(b.sentTimestamp).getTime() -
            new Date(a.sentTimestamp).getTime()
        )
        .slice(0, 6),
    [emailLogs, selectedId]
  );

  async function handleCopyLink() {
    if (!currentTrackingUrl) return;
    try {
      await navigator.clipboard.writeText(currentTrackingUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika browser membatasi clipboard API
    }
  }

  async function handleSend(isTest: boolean) {
    setError(null);
    setSuccess(null);

    if (!selectedId) {
      setError("Shipment wajib dipilih.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/email/pre-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idShipment: selectedId,
          stage,
          recipientEmail: recipientEmail.trim(),
          isTest,
        }),
      });

      const body = (await res.json()) as {
        data?: {
          emailLog: EmailLog;
          provider: string;
          usedFallbackTemplate: boolean;
        };
        emailLog?: EmailLog;
        error?: string;
      };

      const logToAdd = body.data?.emailLog ?? body.emailLog;
      if (logToAdd) {
        setEmailLogs((prev) => [logToAdd, ...prev]);
      }

      if (!res.ok || !body.data) {
        setError(body.error || "Gagal mengirim email Pre-Alert.");
        return;
      }

      const modeNote =
        body.data.provider === "resend" ? "via Resend" : "(simulasi lokal)";
      setSuccess(
        `${isTest ? "Email uji" : "Pre-Alert"} tahap ${stage} berhasil dikirim ke ${
          body.data.emailLog.recipientEmail
        } ${modeNote}.`
      );
    } catch {
      setError("Terjadi gangguan koneksi saat mengirim email.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="top">
        <div>
          <h1>Kirim Pre-Alert</h1>
          <p className="sub">
            Pilih shipment dan tahapan; template, tautan tracking bertanda
            tangan, dan penerima terisi otomatis.
          </p>
        </div>
        <div className="row" />
      </div>

      <div className="split">
        <div>
          {error && <div className="alert">{error}</div>}
          {success && <div className="alert s">{success}</div>}

          <div className="f">
            <label htmlFor="pa-shipment">Shipment</label>
            <select
              id="pa-shipment"
              value={selectedId}
              onChange={(e) => handleShipmentChange(e.target.value)}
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

          <div className="f">
            <label htmlFor="pa-stage">Tahapan status</label>
            <select
              id="pa-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value as EmailTemplateStage)}
            >
              <option value="Departure">Departure</option>
              <option value="Transit">Transit</option>
              <option value="Landing">Landing</option>
              <option value="Received">Received</option>
              <option value="Booking">Booking (Konfirmasi)</option>
            </select>
            {preview.usedFallback && (
              <div className="hint">
                Template khusus tahap ini belum ada — sistem menggunakan
                template default.
              </div>
            )}
          </div>

          <div className="f">
            <label htmlFor="pa-recipient">Penerima</label>
            <input
              id="pa-recipient"
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="ops@perusahaan.example"
            />
            <div className="hint">Diambil otomatis dari data Customer.</div>
          </div>

          <h2>Pratinjau</h2>
          <div className="mail-card">
            <div className="mail-head">
              <span className="mail-head-label">Kepada</span>
              <span>{recipientEmail || "—"}</span>
              <span className="mail-head-label">Subjek</span>
              <b>{preview.subject}</b>
            </div>
            <div className="mail-body">{preview.body}</div>
          </div>

          <div className="row" style={{ marginTop: "12px" }}>
            <button
              type="button"
              className="btn p"
              onClick={() => handleSend(false)}
              disabled={sending}
            >
              {sending ? "Mengirim..." : "Kirim pre-alert"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => handleSend(true)}
              disabled={sending}
            >
              Kirim email uji
            </button>
          </div>
        </div>

        <div className="pane">
          {currentTrackingUrl && (
            <div
              style={{
                paddingBottom: "16px",
                marginBottom: "18px",
                borderBottom: "1px solid var(--bd)",
              }}
            >
              <h2 style={{ marginTop: 0, marginBottom: "8px" }}>
                Tautan Tracking Customer
              </h2>
              <div className="track-url-box mono" title={currentTrackingUrl}>
                {currentTrackingUrl}
              </div>
              <div className="row" style={{ marginTop: "10px" }}>
                <button
                  type="button"
                  className="btn sm-btn"
                  onClick={handleCopyLink}
                >
                  {copied ? (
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
                  href={currentTrackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn sm-btn"
                >
                  Buka portal
                  <ExternalLink
                    size={13}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          )}

          <h2 style={{ marginTop: 0 }}>Hasil terakhir</h2>
          {recentLogs.length === 0 ? (
            <p className="mu">
              Belum ada riwayat pengiriman email untuk shipment ini.
            </p>
          ) : (
            <ul className="tl">
              {recentLogs.map((log) => {
                const isOk = log.deliveryStatus === "Terkirim";
                return (
                  <li key={log.idEmailLog} className={isOk ? "d" : "e"}>
                    <b className={isOk ? undefined : "er"}>
                      {log.deliveryStatus}
                    </b>
                    <small>
                      {log.recipientEmail} ·{" "}
                      {formatShortDateTime(log.sentTimestamp)}
                      {log.errorMessage ? (
                        <>
                          <br />
                          {log.errorMessage}
                        </>
                      ) : null}
                      {!isOk && (
                        <>
                          <br />
                          <Link href="/email/logs">Lihat di log</Link>
                        </>
                      )}
                    </small>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
