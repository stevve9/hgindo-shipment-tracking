"use client";

import { Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { Customer } from "@/types/database";

interface CustomerManagerProps {
  initialCustomers: Customer[];
}

export function CustomerManager({ initialCustomers }: CustomerManagerProps) {
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [panelMode, setPanelMode] = useState<"closed" | "create" | "edit">(
    "closed"
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // State formulir (muncul hanya saat tombol Tambah customer atau baris customer ditekan)
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [nomorTelepon, setNomorTelepon] = useState("");
  const [alamat, setAlamat] = useState("");

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.idCustomer.toLowerCase().includes(q) ||
        c.nama.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.nomorTelepon.toLowerCase().includes(q)
    );
  }, [customers, search]);

  function selectCustomer(c: Customer) {
    setPanelMode("edit");
    setSelectedId(c.idCustomer);
    setNama(c.nama);
    setEmail(c.email);
    setNomorTelepon(c.nomorTelepon);
    setAlamat(c.alamat);
    setError(null);
    setSuccess(null);
    setConfirmDelete(false);
  }

  function startCreate() {
    setPanelMode("create");
    setSelectedId(null);
    setNama("");
    setEmail("");
    setNomorTelepon("");
    setAlamat("");
    setError(null);
    setSuccess(null);
    setConfirmDelete(false);
  }

  function closePanel() {
    setPanelMode("closed");
    setSelectedId(null);
    setNama("");
    setEmail("");
    setNomorTelepon("");
    setAlamat("");
    setError(null);
    setConfirmDelete(false);
  }

  function handleCancel() {
    closePanel();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!nama.trim() || !email.trim()) {
      setError("Data wajib (nama dan email) tidak lengkap.");
      return;
    }

    setSaving(true);
    try {
      const url = selectedId
        ? `/api/master/customers/${encodeURIComponent(selectedId)}`
        : "/api/master/customers";
      const method = selectedId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: nama.trim(),
          email: email.trim(),
          nomorTelepon: nomorTelepon.trim(),
          alamat: alamat.trim(),
        }),
      });

      const body = (await res.json()) as { data?: Customer; error?: string };
      if (!res.ok || !body.data) {
        setError(body.error || "Gagal menyimpan data customer.");
        return;
      }

      const saved = body.data;
      if (selectedId) {
        setCustomers((prev) =>
          prev.map((c) => (c.idCustomer === saved.idCustomer ? saved : c))
        );
        setSuccess(`Perubahan untuk ${saved.idCustomer} berhasil disimpan.`);
      } else {
        setCustomers((prev) => [...prev, saved]);
        selectCustomer(saved);
        setSuccess(`Customer baru ${saved.idCustomer} berhasil ditambahkan.`);
      }
    } catch {
      setError("Terjadi gangguan koneksi saat menyimpan data.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedId) return;
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const res = await fetch(
        `/api/master/customers/${encodeURIComponent(selectedId)}`,
        { method: "DELETE" }
      );
      const body = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok) {
        setError(body.error || "Gagal menghapus data customer.");
        setConfirmDelete(false);
        return;
      }

      const remaining = customers.filter((c) => c.idCustomer !== selectedId);
      setCustomers(remaining);
      closePanel();
      setSuccess(`Customer ${selectedId} berhasil dihapus.`);
    } catch {
      setError("Terjadi gangguan koneksi saat menghapus data.");
    } finally {
      setSaving(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div>
      <div className="top">
        <div>
          <h1>Data Customer</h1>
          <p className="sub">Kontak penerima notifikasi dan pemilik shipment.</p>
        </div>
        <div className="row">
          <button type="button" className="btn p" onClick={startCreate}>
            <Plus size={14} strokeWidth={2} aria-hidden="true" />
            <span>Tambah customer</span>
          </button>
        </div>
      </div>

      {panelMode === "closed" && success && (
        <div className="alert s" style={{ marginBottom: "14px" }}>
          {success}
        </div>
      )}

      <div className={panelMode === "closed" ? undefined : "split"}>
        <div>
          <div
            className="row"
            style={{ marginBottom: "12px", justifyContent: "space-between" }}
          >
            <div className="search-wrap">
              <Search size={14} strokeWidth={1.8} aria-hidden="true" />
              <input
                placeholder="Cari nama atau email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span className="mu" style={{ fontSize: "12.5px" }}>
              {filtered.length} customer
            </span>
          </div>

          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Telepon</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="mu">
                      Tidak ada data customer yang cocok.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => {
                    const isSel =
                      panelMode === "edit" && selectedId === c.idCustomer;
                    return (
                      <tr
                        key={c.idCustomer}
                        className={`clickable${isSel ? " sel" : ""}`}
                        onClick={() => selectCustomer(c)}
                      >
                        <td>
                          <span className="mono">{c.idCustomer}</span>
                        </td>
                        <td>{isSel ? <b>{c.nama}</b> : c.nama}</td>
                        <td>{c.email}</td>
                        <td>{c.nomorTelepon}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Klik baris untuk mengubah atau menghapus data customer, atau tekan
            &ldquo;Tambah customer&rdquo; untuk mendaftarkan customer baru.
          </p>
        </div>

        {panelMode !== "closed" && (
          <div className="pane">
            <div
              className="row"
              style={{
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h2 style={{ margin: 0 }}>
                {panelMode === "edit" && selectedId
                  ? `Ubah customer · ${selectedId}`
                  : "Tambah customer"}
              </h2>
              <button
                type="button"
                className="btn icon-btn sm"
                onClick={closePanel}
                title="Tutup formulir"
                aria-label="Tutup formulir customer"
              >
                <X size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>

            {error && <div className="alert">{error}</div>}
            {success && <div className="alert s">{success}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <div className="f">
                <label htmlFor="cust-nama">Nama</label>
                <input
                  id="cust-nama"
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nama perusahaan atau perorangan"
                />
              </div>

              <div className="f">
                <label htmlFor="cust-email">Email</label>
                <input
                  id="cust-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ops@perusahaan.example"
                />
                <div className="hint">
                  Format email divalidasi saat disimpan.
                </div>
              </div>

              <div className="f">
                <label htmlFor="cust-telp">Nomor telepon</label>
                <input
                  id="cust-telp"
                  type="text"
                  value={nomorTelepon}
                  onChange={(e) => setNomorTelepon(e.target.value)}
                  placeholder="021-xxxx-xxxx"
                />
              </div>

              <div className="f">
                <label htmlFor="cust-alamat">Alamat</label>
                <textarea
                  id="cust-alamat"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Alamat lengkap customer"
                />
              </div>

              <div className="row">
                <button type="submit" className="btn p" disabled={saving}>
                  {saving
                    ? "Menyimpan..."
                    : panelMode === "edit"
                    ? "Simpan perubahan"
                    : "Simpan"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleCancel}
                  disabled={saving}
                >
                  Batal
                </button>
                {panelMode === "edit" && selectedId && !confirmDelete && (
                  <button
                    type="button"
                    className="btn danger btn-right"
                    onClick={() => setConfirmDelete(true)}
                    disabled={saving}
                  >
                    Hapus
                  </button>
                )}
              </div>

              {panelMode === "edit" && selectedId && confirmDelete && (
                <div className="alert w" style={{ marginTop: "14px" }}>
                  Yakin ingin menghapus <b>{selectedId}</b>?
                  <div className="row" style={{ marginTop: "8px" }}>
                    <button
                      type="button"
                      className="btn danger"
                      onClick={handleDelete}
                      disabled={saving}
                    >
                      Ya, hapus permanen
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setConfirmDelete(false)}
                      disabled={saving}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
