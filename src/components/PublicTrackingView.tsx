import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { CopyIdButton } from "@/components/CopyIdButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TRACKING_STAGE_SEQUENCE } from "@/lib/constants";
import {
  formatShortDate,
  formatShortDateTime,
  getShipmentStatusTagClass,
} from "@/lib/format";
import type { PublicTrackingData } from "@/lib/public-tracking";

interface PublicTrackingViewProps {
  data: PublicTrackingData | null;
  searchedValue?: string;
  isInvalid?: boolean;
  isInternalAgent: boolean;
}

export function PublicTrackingView({
  data,
  searchedValue,
  isInvalid,
  isInternalAgent,
}: PublicTrackingViewProps) {
  const topBar = (
    <div
      style={{
        padding: "12px 24px",
        borderBottom: "1px solid var(--bd)",
        fontSize: "13px",
      }}
    >
      <div
        className="row"
        style={{
          maxWidth: "1040px",
          margin: "0 auto",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div className="row" style={{ gap: "12px" }}>
          {isInternalAgent ? (
            <>
              <Link href="/beranda" className="back-link">
                <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                Kembali ke sistem internal
              </Link>
              <span className="nav-divider" aria-hidden="true" />
              <span className="mu">Pratinjau tampilan portal publik</span>
            </>
          ) : (
            <>
              <Link href="/" className="back-link">
                <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                Halaman utama
              </Link>
              <span className="nav-divider" aria-hidden="true" />
              <span className="mu">Portal pelacakan publik · tanpa login</span>
            </>
          )}
        </div>
        <ThemeToggle compact />
      </div>
    </div>
  );

  // Cabang Else UC-11: Tautan Tidak Valid (sesuai 03-linimasa-tautan-tidak-valid.html)
  if (isInvalid || (!data && searchedValue)) {
    const shownQuery =
      searchedValue && searchedValue !== "tautan-tidak-valid"
        ? searchedValue
        : "176-4820391";

    return (
      <div>
        {topBar}
        <div className="bare">
          <div className="row mu" style={{ marginBottom: "24px", gap: "10px" }}>
            <BrandMark title="HGIndo" size="sm" />
            <span>Pelacakan pengiriman</span>
          </div>

          <h1>Tautan tidak valid</h1>
          <p className="sub">
            Tautan atau nomor AWB/BL yang Anda masukkan tidak ditemukan. Tautan
            mungkin salah salin atau sudah tidak berlaku.
          </p>

          <div className="alert" style={{ marginTop: "20px" }}>
            Nomor / token yang dicari:{" "}
            <span className="mono">{shownQuery}</span> (periksa kembali ejaan
            atau salin ulang tautan dari email Pre-Alert)
          </div>

          <form
            action="/track"
            method="get"
            className="row"
            style={{ margin: "20px 0" }}
          >
            <input
              name="q"
              type="text"
              style={{ flex: 1, minWidth: "220px" }}
              placeholder="Nomor AWB, BL, atau ID Booking"
              defaultValue={
                searchedValue && searchedValue !== "tautan-tidak-valid"
                  ? searchedValue
                  : ""
              }
            />
            <button type="submit" className="btn p">
              Cari lagi
            </button>
          </form>

          <p className="hint">
            Masih tidak ketemu? Hubungi agen Anda di HGIndo dengan menyebut
            nomor yang tertera di dokumen.
          </p>
        </div>
      </div>
    );
  }

  // Keadaan awal untuk tamu tanpa parameter pencarian
  if (!data) {
    return (
      <div>
        {topBar}
        <div className="bare">
          <div className="row mu" style={{ marginBottom: "24px", gap: "10px" }}>
            <BrandMark title="HGIndo" size="sm" />
            <span>Pelacakan pengiriman</span>
          </div>

          <h1>Lacak Pengiriman</h1>
          <p className="sub">
            Masukkan nomor Air Waybill (AWB), Bill of Lading (BL), atau nomor
            booking Anda untuk melihat linimasa status dan dokumen pengiriman.
          </p>

          <form
            action="/track"
            method="get"
            className="row"
            style={{ margin: "20px 0" }}
          >
            <input
              name="q"
              type="text"
              style={{ flex: 1, minWidth: "220px" }}
              placeholder="Contoh: HLCUJKT261104412 atau 618-33017204"
            />
            <button type="submit" className="btn p">
              Lacak
            </button>
          </form>

          <p className="hint">
            Anda juga dapat langsung membuka tautan unik yang dikirimkan pada
            email Pre-Alert dari PT HGINDO.
          </p>
        </div>
      </div>
    );
  }

  // Cabang valid UC-11 (sesuai 02-linimasa-dokumen-pengiriman.html)
  const {
    shipment,
    customerName,
    statusLogs,
    documents,
    latestPrediction,
    signedToken,
  } = data;
  const primaryRef =
    shipment.moda === "AIR"
      ? shipment.nomorAWB
        ? `AWB ${shipment.nomorAWB}`
        : shipment.idShipment
      : shipment.nomorBL
      ? `BL ${shipment.nomorBL}`
      : shipment.idShipment;

  const defaultSearchVal =
    searchedValue ||
    shipment.nomorAWB ||
    shipment.nomorBL ||
    shipment.idShipment;

  const latestPosition =
    statusLogs[0]?.lokasiAktual ?? shipment.portOfLoading;

  const activeStageIndex = TRACKING_STAGE_SEQUENCE.indexOf(
    shipment.statusTerakhir as (typeof TRACKING_STAGE_SEQUENCE)[number]
  );

  return (
    <div>
      {topBar}
      <div className="bare">
        <div className="row mu" style={{ marginBottom: "24px", gap: "10px" }}>
          <BrandMark title="HGIndo" size="sm" />
          <span>Pelacakan pengiriman</span>
        </div>

        <form
          action="/track"
          method="get"
          className="row"
          style={{ marginBottom: "24px" }}
        >
          <input
            name="q"
            type="text"
            style={{ flex: 1, minWidth: "220px" }}
            defaultValue={defaultSearchVal}
            placeholder="Nomor AWB, BL, atau ID Booking"
          />
          <button type="submit" className="btn p">
            Lacak
          </button>
        </form>

        <div className="row" style={{ alignItems: "center", gap: "10px" }}>
          <h1 className="mono" style={{ fontSize: "20px" }}>
            {primaryRef}
          </h1>
          <span className={getShipmentStatusTagClass(shipment.statusTerakhir)}>
            {shipment.statusTerakhir}
          </span>
        </div>

        <p className="sub" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
          <span className="mono">{shipment.idShipment}</span>
          <CopyIdButton value={shipment.idShipment} />
          <span>
            · {shipment.portOfLoading} → {shipment.portOfDischarge}
          </span>
        </p>

        <div className="track-stepper" aria-label="Progres pengiriman">
          {TRACKING_STAGE_SEQUENCE.map((stage, idx) => {
            const isReached = activeStageIndex >= idx;
            const isCurrent = activeStageIndex === idx;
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

            const labelClass = isCurrent
              ? "track-step-label current"
              : isReached
              ? "track-step-label reached"
              : "track-step-label";

            return (
              <div key={stage}>
                <div className={barClass} />
                <div className={labelClass}>{stage}</div>
              </div>
            );
          })}
        </div>

        <dl
          className="kv"
          style={{
            marginTop: "18px",
            padding: "14px 0",
            borderTop: "1px solid var(--bd)",
            borderBottom: "1px solid var(--bd)",
          }}
        >
          {customerName && (
            <>
              <dt>Customer</dt>
              <dd>
                <b>{customerName}</b>
              </dd>
            </>
          )}
          <dt>Posisi terkini</dt>
          <dd>{latestPosition}</dd>
          <dt>Estimasi tiba (ETA)</dt>
          <dd>
            {latestPrediction
              ? formatShortDate(latestPrediction.predictedETA)
              : "Menunggu jadwal"}
          </dd>
          <dt>Moda &amp; Carrier</dt>
          <dd>
            {shipment.moda} · {shipment.carrierName}
          </dd>
          {shipment.nomorAWB && !primaryRef.includes(shipment.nomorAWB) && (
            <>
              <dt>Nomor AWB</dt>
              <dd className="mono">{shipment.nomorAWB}</dd>
            </>
          )}
          {shipment.nomorBL && !primaryRef.includes(shipment.nomorBL) && (
            <>
              <dt>Nomor BL</dt>
              <dd className="mono">{shipment.nomorBL}</dd>
            </>
          )}
        </dl>

        <h2>Riwayat status</h2>
        <ul className="tl">
          {statusLogs.map((log, idx) => (
            <li key={log.idStatusLog} className={idx === 0 ? "c" : "d"}>
              <b>{log.tahapanStatus}</b>
              <small>
                {log.lokasiAktual} ·{" "}
                {formatShortDateTime(log.tanggalWaktuAktual)}
                {log.catatan ? ` · ${log.catatan}` : ""}
              </small>
            </li>
          ))}

          <li className={statusLogs.length === 0 ? "c" : "d"}>
            <b>
              {shipment.statusTerakhir === "Booking Terkonfirmasi"
                ? "Booking Terkonfirmasi"
                : "Booking Dibuat"}
            </b>
            <small>
              {shipment.portOfLoading} ·{" "}
              {formatShortDateTime(shipment.tanggalBooking)}
            </small>
          </li>
        </ul>

        <h2>Dokumen</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Jenis</th>
                <th>Nama file</th>
                <th>Diunggah</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="mu">
                    Belum ada dokumen pengiriman yang tersedia.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                  <tr key={doc.idDocument}>
                    <td>{doc.jenisDokumen}</td>
                    <td className="mono">{doc.namaFile}</td>
                    <td className="mu">{formatShortDate(doc.tanggalUpload)}</td>
                    <td style={{ textAlign: "right" }}>
                      <a
                        className="btn sm-btn"
                        href={`/api/track/document/${encodeURIComponent(
                          doc.idDocument
                        )}?token=${encodeURIComponent(signedToken)}`}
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
      </div>
    </div>
  );
}
