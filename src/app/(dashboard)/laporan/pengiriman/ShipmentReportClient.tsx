"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  ShipmentReportCriteria,
  ShipmentReportRow,
} from "@/lib/report-service";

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
                Ekspor PDF
              </a>
              <a className="btn" href={buildExportHref("xlsx")}>
                Ekspor Excel
              </a>
            </>
          ) : (
            <>
              <button type="button" className="btn" disabled>
                Ekspor PDF
              </button>
              <button type="button" className="btn" disabled>
                Ekspor Excel
              </button>
            </>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => window.print()}
          >
            Cetak
          </button>
        </div>
      </div>

      <form
        onSubmit={handleFilter}
        className="row no-print"
        style={{ marginBottom: "16px", alignItems: "end" }}
        noValidate
      >
        <div>
          <div className="f">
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
          <div className="f">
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
          <div className="f">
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
        <div className="f">
          <button type="submit" className="btn p" disabled={loading}>
            {loading ? "Memuat..." : "Tampilkan"}
          </button>
        </div>
      </form>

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
                  <td>{r.status}</td>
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
