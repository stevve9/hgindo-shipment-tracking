"use client";

import Link from "next/link";
import { useState } from "react";
import { getRiskTagClass } from "@/lib/format";
import type {
  DemurrageReportCriteria,
  DemurrageReportRow,
} from "@/lib/report-service";

interface DemurrageReportClientProps {
  initialRows: DemurrageReportRow[];
  initialStart: string;
  initialEnd: string;
}

export function DemurrageReportClient({
  initialRows,
  initialStart,
  initialEnd,
}: DemurrageReportClientProps) {
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [risk, setRisk] = useState<DemurrageReportCriteria["risk"]>("ALL");
  const [rows, setRows] = useState<DemurrageReportRow[]>(initialRows);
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
        risk,
        format: "json",
      });
      const res = await fetch(`/api/reports/demurrage?${qs.toString()}`);
      const body = (await res.json()) as {
        data?: DemurrageReportRow[];
        error?: string;
      };

      if (!res.ok || !body.data) {
        setError(body.error || "Gagal memuat laporan demurrage risk.");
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
      risk,
      format,
    });
    return `/api/reports/demurrage?${qs.toString()}`;
  }

  const criteriaValid = Boolean(startDate && endDate && startDate <= endDate);

  return (
    <div>
      <div className="top">
        <div>
          <h1>Laporan Demurrage Risk</h1>
          <p className="sub">
            Rekap kargo berisiko atau terkena demurrage berdasarkan free time
            dan hasil prediksi AI.
          </p>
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
            <label htmlFor="dem-start">Periode awal</label>
            <input
              id="dem-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
        </div>
        <div>
          <div className="f">
            <label htmlFor="dem-end">Periode akhir</label>
            <input
              id="dem-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>
        <div>
          <div className="f">
            <label htmlFor="dem-risk">Kategori risiko</label>
            <select
              id="dem-risk"
              value={risk}
              onChange={(e) =>
                setRisk(e.target.value as DemurrageReportCriteria["risk"])
              }
            >
              <option value="ALL">Semua</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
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
              <th>Shipment</th>
              <th>Customer</th>
              <th>Free time</th>
              <th>ETA prediksi</th>
              <th>Delay</th>
              <th>Skor</th>
              <th>Kategori</th>
              <th>Sisa</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="mu">
                  Tidak ada data demurrage risk sesuai kriteria periode.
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
                  <td>{r.freeTimeDays} hari</td>
                  <td>{r.predictedETA}</td>
                  <td>{r.estimatedDelayDays} hari</td>
                  <td>{r.delayRiskScore.toFixed(2).replace(".", ",")}</td>
                  <td>
                    <span className={getRiskTagClass(r.riskCategory)}>
                      {r.riskCategory}
                    </span>
                  </td>
                  <td>
                    <b
                      className={
                        r.remainingFreeTime <= 1
                          ? "er"
                          : r.remainingFreeTime <= 2
                          ? "wr"
                          : undefined
                      }
                    >
                      {r.remainingFreeTime} hari
                    </b>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">{rows.length} shipment sesuai kriteria laporan.</p>
    </div>
  );
}
