"use client";

import { FileUp, Search, UserCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CopyIdButton } from "@/components/CopyIdButton";
import type { ShipmentListItem } from "@/lib/booking-repository";
import { SHIPMENT_STATUS_OPTIONS } from "@/lib/constants";
import { formatShortRoute, getShipmentStatusTagClass } from "@/lib/format";

interface BookingListClientProps {
  items: ShipmentListItem[];
  docCounts: Record<string, number>;
}

export function BookingListClient({
  items,
  docCounts,
}: BookingListClientProps) {
  const [search, setSearch] = useState("");
  const [modaFilter, setModaFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (modaFilter !== "ALL" && item.shipment.moda !== modaFilter) {
        return false;
      }
      if (
        statusFilter !== "ALL" &&
        item.shipment.statusTerakhir !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.shipment.idShipment.toLowerCase().includes(q) ||
        (item.shipment.nomorAWB ?? "").toLowerCase().includes(q) ||
        (item.shipment.nomorBL ?? "").toLowerCase().includes(q) ||
        (item.customer?.nama ?? "").toLowerCase().includes(q) ||
        item.shipment.portOfLoading.toLowerCase().includes(q) ||
        item.shipment.portOfDischarge.toLowerCase().includes(q)
      );
    });
  }, [items, search, modaFilter, statusFilter]);

  return (
    <div>
      <div className="top">
        <div>
          <h1>Daftar Booking</h1>
          <p className="sub">
            {items.length} shipment tercatat, diurutkan dari booking terbaru.
          </p>
        </div>
        <div className="row">
          <Link className="btn p" href="/booking/baru">
            Add Shipment Booking
          </Link>
        </div>
      </div>

      <div className="row" style={{ marginBottom: "12px" }}>
        <div className="search-wrap">
          <Search size={14} strokeWidth={1.8} aria-hidden="true" />
          <input
            placeholder="Cari ID, AWB, BL, atau customer"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          style={{ width: "auto" }}
          value={modaFilter}
          onChange={(e) => setModaFilter(e.target.value)}
          aria-label="Filter moda"
        >
          <option value="ALL">Semua moda</option>
          <option value="SEA">SEA</option>
          <option value="AIR">AIR</option>
        </select>
        <select
          style={{ width: "auto" }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter status"
        >
          <option value="ALL">Semua status</option>
          {SHIPMENT_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        {(search || modaFilter !== "ALL" || statusFilter !== "ALL") && (
          <button
            type="button"
            className="btn sm-btn"
            onClick={() => {
              setSearch("");
              setModaFilter("ALL");
              setStatusFilter("ALL");
            }}
          >
            Reset filter
          </button>
        )}
      </div>

      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>ID Shipment</th>
              <th>Customer</th>
              <th>Moda</th>
              <th>Rute</th>
              <th>Status</th>
              <th style={{ textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="mu">
                  Tidak ada booking yang sesuai kriteria filter.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const { shipment, customer, overseasAgent } = item;
                const docCount = docCounts[shipment.idShipment] ?? 0;
                const needsConfirm =
                  shipment.statusTerakhir === "Booking Dibuat";
                return (
                  <tr key={shipment.idShipment}>
                    <td>
                      <span className="id-cell">
                        <Link
                          className="mono"
                          href={`/booking/${shipment.idShipment}`}
                        >
                          {shipment.idShipment}
                        </Link>
                        <CopyIdButton value={shipment.idShipment} />
                      </span>
                    </td>
                    <td>{customer?.nama ?? shipment.idCustomer}</td>
                    <td>{shipment.moda}</td>
                    <td>
                      {formatShortRoute(
                        shipment.portOfLoading,
                        shipment.portOfDischarge
                      )}
                    </td>
                    <td>
                      <span
                        className={getShipmentStatusTagClass(
                          shipment.statusTerakhir
                        )}
                      >
                        {shipment.statusTerakhir}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div
                        className="row"
                        style={{
                          justifyContent: "flex-end",
                          gap: "6px",
                          flexWrap: "nowrap",
                        }}
                      >
                        <Link
                          href={`/booking/${shipment.idShipment}#dokumen`}
                          className="icon-btn"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                            padding: "4px 6px",
                            borderRadius: "6px",
                            color: docCount > 0 ? "var(--ac)" : "var(--mu)",
                            fontSize: "11.5px",
                            fontWeight: 600,
                            textDecoration: "none",
                          }}
                          title={
                            docCount > 0
                              ? `Dokumen pengiriman (${docCount} file) · Klik untuk unggah/kelola`
                              : "Upload Dokumen Shipping (AWB/BL, Invoice, Packing List)"
                          }
                          aria-label={`Upload dokumen ${shipment.idShipment}`}
                        >
                          <FileUp size={15} strokeWidth={1.8} aria-hidden="true" />
                          {docCount > 0 && <span>{docCount}</span>}
                        </Link>
                        <Link
                          href={`/booking/${shipment.idShipment}#assign-agen`}
                          className="icon-btn"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            padding: "4px 6px",
                            borderRadius: "6px",
                            color: overseasAgent ? "var(--ok)" : "var(--mu)",
                            textDecoration: "none",
                          }}
                          title={
                            overseasAgent
                              ? `Agen luar negeri: ${overseasAgent.nameAgent} (${overseasAgent.negara}) · Klik untuk ubah`
                              : "Assign Agen Luar Negeri untuk shipment ini"
                          }
                          aria-label={`Assign agen luar negeri ${shipment.idShipment}`}
                        >
                          <UserCheck size={15} strokeWidth={1.8} aria-hidden="true" />
                        </Link>
                        <Link
                          className={needsConfirm ? "btn p sm-btn" : "btn sm-btn"}
                          href={`/booking/${shipment.idShipment}${
                            needsConfirm ? "#konfirmasi" : ""
                          }`}
                        >
                          {needsConfirm ? "Konfirmasi" : "Detail"}
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Menampilkan {filtered.length} dari {items.length} shipment. Arahkan
        kursor atau klik ikon dokumen &amp; agen di kolom Aksi untuk langsung
        mengunggah dokumen shipping atau menugaskan agen luar negeri.
      </p>
    </div>
  );
}
