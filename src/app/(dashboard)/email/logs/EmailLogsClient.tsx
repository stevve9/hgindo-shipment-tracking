"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatShortDateTime } from "@/lib/format";
import type { EmailLogItem } from "@/lib/status-email-repository";
import type { EmailLog } from "@/types/database";

interface EmailLogsClientProps {
  initialLogs: EmailLogItem[];
}

export function EmailLogsClient({ initialLogs }: EmailLogsClientProps) {
  const [items, setItems] = useState<EmailLogItem[]>(initialLogs);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialLogs
      .filter((i) => i.log.deliveryStatus === "Gagal Kirim")
      .map((i) => i.log.idEmailLog)
  );

  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (
        statusFilter !== "ALL" &&
        item.log.deliveryStatus !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.log.idEmailLog.toLowerCase().includes(q) ||
        item.log.idShipment.toLowerCase().includes(q) ||
        item.log.recipientEmail.toLowerCase().includes(q) ||
        item.templateName.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  function toggleSelection(idEmailLog: string) {
    setSelectedIds((prev) =>
      prev.includes(idEmailLog)
        ? prev.filter((id) => id !== idEmailLog)
        : [...prev, idEmailLog]
    );
  }

  async function handleResend(idsToResend: string[]) {
    if (idsToResend.length === 0) {
      setError("Pilih minimal satu email Gagal Kirim untuk dikirim ulang.");
      return;
    }

    setError(null);
    setSuccess(null);
    setResending(true);

    try {
      const res = await fetch("/api/email/logs/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: idsToResend }),
      });

      const body = (await res.json()) as {
        data?: {
          updated: EmailLog[];
          succeededCount: number;
          failedCount: number;
        };
        error?: string;
      };

      if (!res.ok || !body.data) {
        setError(body.error || "Gagal mengirim ulang email.");
        return;
      }

      const updatedMap = new Map(
        body.data.updated.map((u) => [u.idEmailLog, u])
      );

      setItems((prev) =>
        prev.map((item) => {
          const replacement = updatedMap.get(item.log.idEmailLog);
          return replacement ? { ...item, log: replacement } : item;
        })
      );

      // Hapus yang sudah berhasil terkirim dari daftar pilihan checkbox
      setSelectedIds((prev) =>
        prev.filter((id) => {
          const u = updatedMap.get(id);
          return !u || u.deliveryStatus !== "Terkirim";
        })
      );

      setSuccess(
        `Kirim ulang selesai: ${body.data.succeededCount} berhasil terkirim, ${body.data.failedCount} masih gagal.`
      );
    } catch {
      setError("Terjadi gangguan koneksi saat mengirim ulang email.");
    } finally {
      setResending(false);
    }
  }

  const activeFailedSelectionCount = selectedIds.filter((id) =>
    items.some(
      (i) => i.log.idEmailLog === id && i.log.deliveryStatus === "Gagal Kirim"
    )
  ).length;

  return (
    <div>
      <div className="top">
        <div>
          <h1>Email Delivery Logs</h1>
          <p className="sub">
            Riwayat pengiriman email ke customer. Email berstatus Gagal Kirim
            dapat dikirim ulang.
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn p"
            disabled={resending || activeFailedSelectionCount === 0}
            onClick={() => handleResend(selectedIds)}
          >
            {resending
              ? "Mengirim ulang..."
              : `Kirim ulang terpilih (${activeFailedSelectionCount})`}
          </button>
        </div>
      </div>

      {error && <div className="alert">{error}</div>}
      {success && <div className="alert s">{success}</div>}

      <div className="row" style={{ marginBottom: "12px" }}>
        <input
          style={{ maxWidth: "280px" }}
          placeholder="Cari penerima atau ID shipment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          style={{ width: "auto" }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter status pengiriman"
        >
          <option value="ALL">Semua status</option>
          <option value="Terkirim">Terkirim</option>
          <option value="Gagal Kirim">Gagal Kirim</option>
        </select>
      </div>

      <div className="tw">
        <table>
          <thead>
            <tr>
              <th style={{ width: "36px" }} />
              <th>Shipment</th>
              <th>Tahapan</th>
              <th>Penerima</th>
              <th>Waktu kirim</th>
              <th>Status</th>
              <th>Keterangan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="mu">
                  Tidak ada riwayat email yang sesuai filter.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const { log } = item;
                const isFailed = log.deliveryStatus === "Gagal Kirim";
                const isChecked = selectedIds.includes(log.idEmailLog);

                return (
                  <tr key={log.idEmailLog}>
                    <td>
                      {isFailed ? (
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelection(log.idEmailLog)}
                          style={{ width: "auto" }}
                          aria-label={`Pilih ${log.idEmailLog}`}
                        />
                      ) : null}
                    </td>
                    <td>
                      <Link
                        className="mono"
                        href={`/booking/${log.idShipment}`}
                      >
                        {log.idShipment}
                      </Link>
                    </td>
                    <td>{item.tahapanStatus}</td>
                    <td>{log.recipientEmail}</td>
                    <td>{formatShortDateTime(log.sentTimestamp)}</td>
                    <td>
                      <span className={isFailed ? "tag er" : "tag ok"}>
                        {log.deliveryStatus}
                      </span>
                    </td>
                    <td>{log.errorMessage || "—"}</td>
                    <td>
                      {isFailed ? (
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: "4px 10px", fontSize: "12px" }}
                          disabled={resending}
                          onClick={() => handleResend([log.idEmailLog])}
                        >
                          Resend
                        </button>
                      ) : (
                        <span className="mu">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Menampilkan {filtered.length} dari {items.length} riwayat pengiriman
        email.
      </p>
    </div>
  );
}
