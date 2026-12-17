"use client";

import { ExternalLink, Search, UserCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShipmentListItem } from "@/lib/booking-repository";
import { formatShortRoute, getShipmentStatusTagClass } from "@/lib/format";
import type { OverseasAgent, Shipment } from "@/types/database";

interface AssignAgentClientProps {
  initialShipments: ShipmentListItem[];
  overseasAgents: OverseasAgent[];
}

export function AssignAgentClient({
  initialShipments,
  overseasAgents,
}: AssignAgentClientProps) {
  const [shipments, setShipments] =
    useState<ShipmentListItem[]>(initialShipments);
  const [search, setSearch] = useState("");
  const [assignmentFilter, setAssignmentFilter] = useState<
    "ALL" | "UNASSIGNED" | "ASSIGNED"
  >("ALL");

  const defaultUnassigned =
    initialShipments.find((s) => !s.shipment.idAgent)?.shipment.idShipment ??
    initialShipments[0]?.shipment.idShipment ??
    "";

  const [selectedShipmentId, setSelectedShipmentId] =
    useState<string>(defaultUnassigned);
  const selectedItem = useMemo(
    () =>
      shipments.find((s) => s.shipment.idShipment === selectedShipmentId) ??
      shipments[0] ??
      null,
    [shipments, selectedShipmentId]
  );

  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    selectedItem?.shipment.idAgent ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const agentMap = useMemo(
    () => new Map(overseasAgents.map((a) => [a.idAgent, a])),
    [overseasAgents]
  );

  const unassignedCount = useMemo(
    () => shipments.filter((s) => !s.shipment.idAgent).length,
    [shipments]
  );

  function handleSelectShipment(item: ShipmentListItem) {
    setSelectedShipmentId(item.shipment.idShipment);
    setSelectedAgentId(item.shipment.idAgent ?? "");
    setError(null);
    setSuccess(null);
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedItem) {
      setError("Pilih shipment yang akan ditugaskan terlebih dahulu.");
      return;
    }
    if (!selectedAgentId) {
      setError("Pilih agen luar negeri mitra terlebih dahulu.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(
          selectedItem.shipment.idShipment
        )}/assign-agent`,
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
        setError(body.error || "Gagal menugaskan agen luar negeri.");
        return;
      }

      const { shipment: updatedShipment, overseasAgent } = body.data;
      setShipments((prev) =>
        prev.map((item) =>
          item.shipment.idShipment === updatedShipment.idShipment
            ? { ...item, shipment: updatedShipment, overseasAgent }
            : item
        )
      );
      setSuccess(
        `Agen ${overseasAgent.nameAgent} (${overseasAgent.negara}) berhasil ditugaskan ke ${updatedShipment.idShipment}.`
      );
    } catch {
      setError("Terjadi gangguan koneksi saat menyimpan penugasan agen.");
    } finally {
      setSaving(false);
    }
  }

  const filteredShipments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter((item) => {
      if (assignmentFilter === "UNASSIGNED" && item.shipment.idAgent) {
        return false;
      }
      if (assignmentFilter === "ASSIGNED" && !item.shipment.idAgent) {
        return false;
      }
      if (!q) return true;
      const agent = item.shipment.idAgent
        ? agentMap.get(item.shipment.idAgent)
        : null;
      return (
        item.shipment.idShipment.toLowerCase().includes(q) ||
        (item.customer?.nama ?? "").toLowerCase().includes(q) ||
        item.shipment.portOfLoading.toLowerCase().includes(q) ||
        item.shipment.portOfDischarge.toLowerCase().includes(q) ||
        (agent?.nameAgent ?? "").toLowerCase().includes(q) ||
        (agent?.namaPerusahaan ?? "").toLowerCase().includes(q) ||
        (agent?.negara ?? "").toLowerCase().includes(q)
      );
    });
  }, [shipments, assignmentFilter, search, agentMap]);

  return (
    <div>
      <div className="top">
        <div>
          <h1>Assign Agen Luar Negeri</h1>
          <p className="sub">
            Tugaskan atau perbarui agen mitra luar negeri yang menangani
            operasional pengiriman di pelabuhan/bandara asal atau tujuan.
          </p>
        </div>
        <div className="row">
          <Link className="btn" href="/master/agen-luar-negeri">
            Kelola Data Agen Luar Negeri
          </Link>
        </div>
      </div>

      <div className="split">
        <div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Formulir Penugasan Agen</h2>
            <p className="hint" style={{ marginBottom: "14px" }}>
              Pilih shipment dari tabel atau dropdown di bawah, lalu tentukan
              agen luar negeri mitra yang ditugaskan.
            </p>

            {error && (
              <div className="alert" style={{ marginBottom: "12px" }}>
                {error}
              </div>
            )}
            {success && (
              <div className="alert s" style={{ marginBottom: "12px" }}>
                {success}
              </div>
            )}

            {shipments.length === 0 ? (
              <div className="alert w">
                Belum ada booking shipment.{" "}
                <Link
                  href="/booking/baru"
                  style={{ textDecoration: "underline" }}
                >
                  Buat booking baru terlebih dahulu
                </Link>
                .
              </div>
            ) : (
              <form onSubmit={handleAssign}>
                <div className="f">
                  <label htmlFor="assign-shipment">1. Pilih Shipment</label>
                  <select
                    id="assign-shipment"
                    value={selectedItem?.shipment.idShipment ?? ""}
                    onChange={(e) => {
                      const found = shipments.find(
                        (s) => s.shipment.idShipment === e.target.value
                      );
                      if (found) handleSelectShipment(found);
                    }}
                  >
                    {shipments.map((item) => {
                      const currentAgent = item.shipment.idAgent
                        ? agentMap.get(item.shipment.idAgent)
                        : null;
                      return (
                        <option
                          key={item.shipment.idShipment}
                          value={item.shipment.idShipment}
                        >
                          {item.shipment.idShipment} ·{" "}
                          {item.customer?.nama ?? "Tanpa customer"} ·{" "}
                          {formatShortRoute(
                            item.shipment.portOfLoading,
                            item.shipment.portOfDischarge
                          )}{" "}
                          [{currentAgent ? currentAgent.nameAgent : "Belum ada agen"}]
                        </option>
                      );
                    })}
                  </select>
                </div>

                {selectedItem && (
                  <div
                    className="row"
                    style={{
                      marginBottom: "14px",
                      fontSize: "12.5px",
                      justifyContent: "space-between",
                    }}
                  >
                    <span className="mu">
                      Moda: <b>{selectedItem.shipment.moda}</b> · Carrier:{" "}
                      <b>{selectedItem.shipment.carrierName}</b> · Status:{" "}
                      <span
                        className={getShipmentStatusTagClass(
                          selectedItem.shipment.statusTerakhir
                        )}
                      >
                        {selectedItem.shipment.statusTerakhir}
                      </span>
                    </span>
                    <Link
                      href={`/booking/${encodeURIComponent(
                        selectedItem.shipment.idShipment
                      )}`}
                      className="btn sm-btn"
                    >
                      <span>Detail Booking</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </Link>
                  </div>
                )}

                <div className="f">
                  <label htmlFor="assign-agent">
                    2. Pilih Agen Luar Negeri Mitra
                  </label>
                  <select
                    id="assign-agent"
                    value={selectedAgentId}
                    onChange={(e) => setSelectedAgentId(e.target.value)}
                  >
                    <option value="">-- Pilih agen luar negeri --</option>
                    {overseasAgents.map((a) => (
                      <option key={a.idAgent} value={a.idAgent}>
                        {a.nameAgent} · {a.namaPerusahaan} ({a.negara} · {a.idAgent})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedAgentId && agentMap.get(selectedAgentId) && (
                  <p className="hint" style={{ marginBottom: "14px" }}>
                    Perusahaan:{" "}
                    <b>{agentMap.get(selectedAgentId)?.namaPerusahaan}</b> · Email:{" "}
                    <b>{agentMap.get(selectedAgentId)?.email}</b>
                  </p>
                )}

                <div className="row" style={{ justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    className="btn p"
                    disabled={saving || !selectedItem || overseasAgents.length === 0}
                  >
                    <UserCheck size={14} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {saving
                        ? "Menyimpan..."
                        : selectedItem?.shipment.idAgent
                        ? "Perbarui Agen Mitra"
                        : "Tugaskan Agen Mitra"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <div>
          <div
            className="row"
            style={{
              marginBottom: "12px",
              justifyContent: "space-between",
              flexWrap: "wrap",
            }}
          >
            <div className="search-wrap">
              <Search size={14} strokeWidth={1.8} aria-hidden="true" />
              <input
                placeholder="Cari shipment, customer, rute, atau agen"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              style={{ width: "auto" }}
              value={assignmentFilter}
              onChange={(e) =>
                setAssignmentFilter(
                  e.target.value as "ALL" | "UNASSIGNED" | "ASSIGNED"
                )
              }
              aria-label="Filter status penugasan"
            >
              <option value="ALL">Semua ({shipments.length})</option>
              <option value="UNASSIGNED">
                Belum ditugaskan ({unassignedCount})
              </option>
              <option value="ASSIGNED">
                Sudah ditugaskan ({shipments.length - unassignedCount})
              </option>
            </select>
          </div>

          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Shipment</th>
                  <th>Rute</th>
                  <th>Agen Luar Negeri</th>
                  <th style={{ textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredShipments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="mu">
                      Tidak ada shipment yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredShipments.map((item) => {
                    const currentAgent = item.shipment.idAgent
                      ? agentMap.get(item.shipment.idAgent)
                      : null;
                    const isSelected =
                      item.shipment.idShipment ===
                      selectedItem?.shipment.idShipment;
                    return (
                      <tr
                        key={item.shipment.idShipment}
                        className={isSelected ? "sel" : undefined}
                      >
                        <td>
                          <div className="m" style={{ fontWeight: 500 }}>
                            {item.shipment.idShipment}
                          </div>
                          <div className="mu" style={{ fontSize: "11.5px" }}>
                            {item.customer?.nama ?? "—"}
                          </div>
                        </td>
                        <td style={{ fontSize: "12.5px" }}>
                          {formatShortRoute(
                            item.shipment.portOfLoading,
                            item.shipment.portOfDischarge
                          )}
                        </td>
                        <td>
                          {currentAgent ? (
                            <div>
                              <div style={{ fontWeight: 500 }}>
                                {currentAgent.nameAgent}
                              </div>
                              <div
                                className="mu"
                                style={{ fontSize: "11.5px" }}
                              >
                                {currentAgent.namaPerusahaan} · {currentAgent.negara}
                              </div>
                            </div>
                          ) : (
                            <span className="tag wr">Belum ditugaskan</span>
                          )}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="btn sm-btn"
                            onClick={() => handleSelectShipment(item)}
                          >
                            {currentAgent ? "Ubah" : "Tugaskan"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
