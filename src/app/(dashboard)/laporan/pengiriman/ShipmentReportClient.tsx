"use client";

import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { getShipmentStatusTagClass } from "@/lib/format";
import type {
  ShipmentReportCriteria,
  ShipmentReportRow,
} from "@/lib/report-service";
import type { ShipmentStatus } from "@/types/database";

interface ShipmentReportClientProps {
  initialRows: ShipmentReportRow[];
  initialStart: string;
  initialEnd: string;
}

export function ShipmentReportClient({
  initialRows,
  initialStart,
  initialEnd,
}: ShipmentReportClientProps) {
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [moda, setModa] = useState<ShipmentReportCriteria["moda"]>("ALL");
  const [rows, setRows] = useState<ShipmentReportRow[]>(initialRows);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const seaCount = useMemo(
    () => rows.filter((r) => r.moda === "SEA").length,
    [rows]
  );
  const airCount = useMemo(
    () => rows.filter((r) => r.moda === "AIR").length,
    [rows]
  );

  async function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!startDate || !endDate || startDate > endDate) {
      setError(
        "Kriteria periode tidak valid. Periode awal tidak boleh melebihi periode akhir."
      );
      setRows([]);
      return;
    }

    setLoading(true);
    try {
      const qs = new URLSearchParams({
        start: startDate,
        end: endDate,
        moda,
        format: "json",
      });
      const res = await fetch(`/api/reports/shipment?${qs.toString()}`);
      const body = (await res.json()) as {
        data?: ShipmentReportRow[];
        error?: string;
      };

      if (!res.ok || !body.data) {
        setError(body.error || "Gagal memuat laporan pengiriman.");
        setRows([]);
        return;
      }

      setRows(body.data);
    } catch {
      setError("Terjadi gangguan koneksi saat memuat laporan.");
    } finally {
      setLoading(false);
    }
  }

  function buildExportHref(format: "pdf" | "xlsx") {
    const qs = new URLSearchParams({
      start: startDate,
      end: endDate,
      moda,
      format,
    });
    return `/api/reports/shipment?${qs.toString()}`;
  }

  const criteriaValid = Boolean(startDate && endDate && startDate <= endDate);

  return (
    <div>
      <div className="top">
        <div>
          <h1>Laporan Pengiriman</h1>
          <p className="sub">Rekap shipment berdasarkan periode dan moda.</p>
        </div>
        <div className="row no-print">
          {criteriaValid ? (
            <>
              <a className="btn" href={buildExportHref("pdf")}>
                <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
                Ekspor PDF
              </a>
              <a className="btn" href={buildExportHref("xlsx")}>
                <FileSpreadsheet
                  size={14}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Ekspor Excel
              </a>
            </>
          ) : (
            <>
              <button type="button" className="btn" disabled>
                <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
                Ekspor PDF
              </button>
              <button type="button" className="btn" disabled>
                <FileSpreadsheet
                  size={14}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Ekspor Excel
              </button>
            </>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => window.print()}
          >
            <Printer size={14} strokeWidth={1.75} aria-hidden="true" />
            Cetak
          </button>
        </div>
      </div>

      <div
        className="row no-print"
        style={{
          marginBottom: "16px",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        <form
          onSubmit={handleFilter}
          className="row"
          style={{ alignItems: "flex-end" }}
          noValidate
        >
          <div>
            <div className="f" style={{ marginBottom: 0 }}>
              <label htmlFor="rep-start">Periode awal</label>
              <input
                id="rep-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <div className="f" style={{ marginBottom: 0 }}>
              <label htmlFor="rep-end">Periode akhir</label>
              <input
                id="rep-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <div className="f" style={{ marginBottom: 0 }}>
              <label htmlFor="rep-moda">Moda</label>
              <select
                id="rep-moda"
                value={moda}
                onChange={(e) =>
                  setModa(e.target.value as ShipmentReportCriteria["moda"])
                }
              >
                <option value="ALL">Semua</option>
                <option value="SEA">SEA</option>
                <option value="AIR">AIR</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn p" disabled={loading}>
            {loading ? "Memuat..." : "Tampilkan"}
          </button>
        </form>

        <div
          className="row"
          style={{ fontSize: "12.5px", gap: "8px", paddingBottom: "8px" }}
        >
          <b>{rows.length} shipment</b>
          <span className="mu">·</span>
          <span className="mu">{seaCount} SEA</span>
          <span className="mu">·</span>
          <span className="mu">{airCount} AIR</span>
        </div>
      </div>

      {error && <div className="alert">{error}</div>}

      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>ID Shipment</th>
              <th>Customer</th>
              <th>AWB</th>
              <th>BL</th>
              <th>Moda</th>
              <th>Rute</th>
              <th>Status</th>
              <th>Booking</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="mu">
                  Tidak ada data pengiriman pada periode dan moda terpilih.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.idShipment}>
                  <td>
                    <Link
                      className="mono"
                      href={`/booking/${r.idShipment}`}
                    >
                      {r.idShipment}
                    </Link>
                  </td>
                  <td>{r.customer}</td>
                  <td className="mono">{r.nomorAWB}</td>
                  <td className="mono">{r.nomorBL}</td>
                  <td>{r.moda}</td>
                  <td>{r.rute}</td>
                  <td>
                    <span
                      className={getShipmentStatusTagClass(
                        r.status as ShipmentStatus
                      )}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td>{r.tanggalBooking}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">{rows.length} shipment sesuai filter.</p>
    </div>
  );
}
