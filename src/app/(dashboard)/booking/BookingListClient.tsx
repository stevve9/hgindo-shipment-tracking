"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShipmentListItem } from "@/lib/booking-repository";
import { SHIPMENT_STATUS_OPTIONS } from "@/lib/constants";
import { formatShortRoute, getShipmentStatusTagClass } from "@/lib/format";

interface BookingListClientProps {
  items: ShipmentListItem[];
}

export function BookingListClient({ items }: BookingListClientProps) {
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
            Buat booking
          </Link>
        </div>
      </div>

      <div className="row" style={{ marginBottom: "12px" }}>
        <input
          style={{ maxWidth: "280px" }}
          placeholder="Cari ID, AWB, BL, atau customer"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
              <th>Free time</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="mu">
                  Tidak ada booking yang sesuai kriteria filter.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const { shipment, customer } = item;
                return (
                  <tr key={shipment.idShipment}>
                    <td>
                      <Link
                        className="mono"
                        href={`/booking/${shipment.idShipment}`}
                      >
                        {shipment.idShipment}
                      </Link>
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
                    <td>{shipment.freeTimeDays} hari</td>
                    <td>
                      <Link
                        href={`/booking/${shipment.idShipment}${
                          shipment.statusTerakhir === "Booking Dibuat"
                            ? "#konfirmasi"
                            : ""
                        }`}
                      >
                        {shipment.statusTerakhir === "Booking Dibuat"
                          ? "Konfirmasi"
                          : "Detail"}
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Menampilkan {filtered.length} dari {items.length} shipment. Klik ID
        Shipment untuk membuka Detail Booking, unggah dokumen, atau kirim
        konfirmasi.
      </p>
    </div>
  );
}
