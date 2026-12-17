"use client";

import { Download, ExternalLink, FileUp, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { ShipmentListItem } from "@/lib/booking-repository";
import { DOCUMENT_TYPES, MAX_DOCUMENT_SIZE_BYTES } from "@/lib/constants";
import {
  formatShortDateTime,
  formatShortRoute,
  getShipmentStatusTagClass,
} from "@/lib/format";
import type { Shipment, ShippingDocument } from "@/types/database";

interface UploadDocumentsClientProps {
  initialShipments: ShipmentListItem[];
  initialDocuments: ShippingDocument[];
}

export function UploadDocumentsClient({
  initialShipments,
  initialDocuments,
}: UploadDocumentsClientProps) {
  const [shipments, setShipments] =
    useState<ShipmentListItem[]>(initialShipments);
  const [documents, setDocuments] =
    useState<ShippingDocument[]>(initialDocuments);

  const [selectedShipmentId, setSelectedShipmentId] = useState<string>(
    initialShipments[0]?.shipment.idShipment ?? ""
  );
  const [search, setSearch] = useState("");
  const [filterSelectedOnly, setFilterSelectedOnly] = useState(false);

  const selectedItem = useMemo(
    () =>
      shipments.find((s) => s.shipment.idShipment === selectedShipmentId) ??
      shipments[0] ??
      null,
    [shipments, selectedShipmentId]
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [jenisDokumen, setJenisDokumen] = useState<string>(
    selectedItem?.shipment.moda === "AIR" ? "Air Waybill" : "Bill of Lading"
  );
  const [docNumberInput, setDocNumberInput] = useState<string>(
    selectedItem?.shipment.moda === "AIR"
      ? selectedItem.shipment.nomorAWB ?? ""
      : selectedItem?.shipment.nomorBL ?? ""
  );
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const shipmentMap = useMemo(
    () => new Map(shipments.map((s) => [s.shipment.idShipment, s])),
    [shipments]
  );

  const docCountByShipment = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of documents) {
      map.set(d.idShipment, (map.get(d.idShipment) ?? 0) + 1);
    }
    return map;
  }, [documents]);

  function handleSelectShipment(idShipment: string) {
    setSelectedShipmentId(idShipment);
    setError(null);
    setSuccess(null);
    const target = shipmentMap.get(idShipment);
    if (target) {
      setJenisDokumen(
        target.shipment.moda === "AIR" ? "Air Waybill" : "Bill of Lading"
      );
      setDocNumberInput(
        target.shipment.moda === "AIR"
          ? target.shipment.nomorAWB ?? ""
          : target.shipment.nomorBL ?? ""
      );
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
    setError(null);
    setSuccess(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const err = validatePickedFile(file);
    if (err) {
      setError(err);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedItem) {
      setError("Pilih shipment tujuan terlebih dahulu.");
      return;
    }

    const err = validatePickedFile(selectedFile);
    if (err || !selectedFile) {
      setError(err || "Berkas belum dipilih.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("jenisDokumen", jenisDokumen);
      if (docNumberInput.trim()) {
        if (selectedItem.shipment.moda === "AIR") {
          fd.append("nomorAWB", docNumberInput.trim());
        } else {
          fd.append("nomorBL", docNumberInput.trim());
        }
      }

      const res = await fetch(
        `/api/bookings/${encodeURIComponent(
          selectedItem.shipment.idShipment
        )}/documents`,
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
        setError(body.error || "Gagal mengunggah dokumen.");
        return;
      }

      const { document: uploadedDoc, shipment: updatedShipment } = body.data;
      setDocuments((prev) => [uploadedDoc, ...prev]);
      setShipments((prev) =>
        prev.map((item) =>
          item.shipment.idShipment === updatedShipment.idShipment
            ? { ...item, shipment: updatedShipment }
            : item
        )
      );
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSuccess(
        `Dokumen ${uploadedDoc.namaFile} (${uploadedDoc.jenisDokumen}) berhasil diunggah ke ${updatedShipment.idShipment}.`
      );
    } catch {
      setError("Terjadi gangguan koneksi saat mengunggah dokumen.");
    } finally {
      setUploading(false);
    }
  }

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (
        filterSelectedOnly &&
        selectedItem &&
        doc.idShipment !== selectedItem.shipment.idShipment
      ) {
        return false;
      }
      if (!q) return true;
      const rel = shipmentMap.get(doc.idShipment);
      return (
        doc.idDocument.toLowerCase().includes(q) ||
        doc.idShipment.toLowerCase().includes(q) ||
        doc.jenisDokumen.toLowerCase().includes(q) ||
        doc.namaFile.toLowerCase().includes(q) ||
        (rel?.customer?.nama ?? "").toLowerCase().includes(q)
      );
    });
  }, [documents, filterSelectedOnly, selectedItem, search, shipmentMap]);

  return (
    <div>
      <div className="top">
        <div>
          <h1>Upload Shipping Documents</h1>
          <p className="sub">
            Unggah dokumen resmi pengiriman (AWB, Bill of Lading, Commercial
            Invoice, Packing List) dan tautkan langsung ke shipment.
          </p>
        </div>
        <div className="row">
          <Link className="btn" href="/booking">
            Daftar Booking
          </Link>
        </div>
      </div>

      <div className="split">
        <div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Formulir Unggah Dokumen</h2>
            <p className="hint" style={{ marginBottom: "14px" }}>
              Langkah: <b>1.</b> Pilih shipment tujuan · <b>2.</b> Tentukan jenis
              dokumen &amp; nomor AWB/BL · <b>3.</b> Pilih berkas PDF/JPG (maks.
              10 MB) lalu klik Unggah.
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
                <Link href="/booking/baru" style={{ textDecoration: "underline" }}>
                  Buat booking baru terlebih dahulu
                </Link>
                .
              </div>
            ) : (
              <form onSubmit={handleUpload}>
                <div className="f">
                  <label htmlFor="doc-shipment">1. Pilih Shipment</label>
                  <select
                    id="doc-shipment"
                    value={selectedItem?.shipment.idShipment ?? ""}
                    onChange={(e) => handleSelectShipment(e.target.value)}
                  >
                    {shipments.map((item) => {
                      const count =
                        docCountByShipment.get(item.shipment.idShipment) ?? 0;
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
                          ({item.shipment.moda} · {count} dok)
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
                      Status:{" "}
                      <span
                        className={getShipmentStatusTagClass(
                          selectedItem.shipment.statusTerakhir
                        )}
                      >
                        {selectedItem.shipment.statusTerakhir}
                      </span>{" "}
                      · Moda: <b>{selectedItem.shipment.moda}</b> (
                      {selectedItem.shipment.carrierName})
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

                <div className="g2">
                  <div className="f">
                    <label htmlFor="doc-type">2. Jenis Dokumen</label>
                    <select
                      id="doc-type"
                      value={jenisDokumen}
                      onChange={(e) => setJenisDokumen(e.target.value)}
                    >
                      {DOCUMENT_TYPES.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="f">
                    <label htmlFor="doc-number">
                      {selectedItem?.shipment.moda === "AIR"
                        ? "Nomor AWB (opsional)"
                        : "Nomor B/L (opsional)"}
                    </label>
                    <input
                      id="doc-number"
                      placeholder={
                        selectedItem?.shipment.moda === "AIR"
                          ? "Contoh: AWB-176-88291042"
                          : "Contoh: BL-EVG-20260412"
                      }
                      value={docNumberInput}
                      onChange={(e) => setDocNumberInput(e.target.value)}
                    />
                  </div>
                </div>

                <div className="f">
                  <label htmlFor="doc-file">
                    3. Berkas Dokumen (PDF / JPG, maks. 10 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    id="doc-file"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                    onChange={(e) =>
                      handleFileChange(e.target.files?.[0] ?? null)
                    }
                  />
                  {selectedFile && (
                    <span className="hint" style={{ display: "block", marginTop: "6px" }}>
                      Siap diunggah: <b>{selectedFile.name}</b> (
                      {(selectedFile.size / 1024).toFixed(1)} KB)
                    </span>
                  )}
                </div>

                <div className="row" style={{ justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    className="btn p"
                    disabled={uploading || !selectedItem}
                  >
                    <FileUp size={14} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {uploading ? "Mengunggah..." : "Unggah Dokumen"}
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
                placeholder="Cari ID dokumen, shipment, file, customer"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <label
              className="row"
              style={{
                gap: "6px",
                fontSize: "12.5px",
                cursor: "pointer",
                margin: 0,
              }}
            >
              <input
                type="checkbox"
                checked={filterSelectedOnly}
                onChange={(e) => setFilterSelectedOnly(e.target.checked)}
                style={{ width: "auto" }}
              />
              <span>Hanya shipment terpilih</span>
            </label>
          </div>

          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Dokumen</th>
                  <th>Shipment</th>
                  <th>Jenis</th>
                  <th>Diunggah</th>
                  <th style={{ textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocuments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="mu">
                      Belum ada dokumen yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredDocuments.map((doc) => {
                    const rel = shipmentMap.get(doc.idShipment);
                    return (
                      <tr key={doc.idDocument}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{doc.namaFile}</div>
                          <div className="m mu" style={{ fontSize: "11.5px" }}>
                            {doc.idDocument}
                          </div>
                        </td>
                        <td>
                          <Link
                            href={`/booking/${encodeURIComponent(
                              doc.idShipment
                            )}`}
                            className="m"
                            style={{ textDecoration: "underline" }}
                          >
                            {doc.idShipment}
                          </Link>
                          {rel?.customer && (
                            <div className="mu" style={{ fontSize: "11.5px" }}>
                              {rel.customer.nama}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="tag">{doc.jenisDokumen}</span>
                        </td>
                        <td className="mu" style={{ fontSize: "12px" }}>
                          {formatShortDateTime(doc.tanggalUpload)}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <a
                            href={`/api/documents/${encodeURIComponent(
                              doc.idDocument
                            )}`}
                            className="btn sm-btn"
                            title="Unduh dokumen"
                          >
                            <Download size={13} aria-hidden="true" />
                            <span>Unduh</span>
                          </a>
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
