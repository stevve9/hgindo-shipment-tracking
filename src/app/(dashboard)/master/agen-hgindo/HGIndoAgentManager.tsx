"use client";

import { Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { HGIndoAgent } from "@/types/database";

interface HGIndoAgentManagerProps {
  initialAgents: HGIndoAgent[];
  currentAgentId: string;
}

export function HGIndoAgentManager({
  initialAgents,
  currentAgentId,
}: HGIndoAgentManagerProps) {
  const [agents, setAgents] = useState<HGIndoAgent[]>(initialAgents);
  const [search, setSearch] = useState("");
  const [panelMode, setPanelMode] = useState<"closed" | "create" | "edit">(
    "closed"
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // State formulir (muncul hanya saat tombol Tambah agen atau baris agen ditekan)
  const [namaHGIndo, setNamaHGIndo] = useState("");
  const [emailHGIndo, setEmailHGIndo] = useState("");
  const [nomorTelepon, setNomorTelepon] = useState("");

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.idAgentHGIndo.toLowerCase().includes(q) ||
        a.namaHGIndo.toLowerCase().includes(q) ||
        a.emailHGIndo.toLowerCase().includes(q) ||
        a.nomorTelepon.toLowerCase().includes(q)
    );
  }, [agents, search]);

  function selectAgent(a: HGIndoAgent) {
    setPanelMode("edit");
    setSelectedId(a.idAgentHGIndo);
    setNamaHGIndo(a.namaHGIndo);
    setEmailHGIndo(a.emailHGIndo);
    setNomorTelepon(a.nomorTelepon);
    setError(null);
    setSuccess(null);
    setConfirmDelete(false);
  }

  function startCreate() {
    setPanelMode("create");
    setSelectedId(null);
    setNamaHGIndo("");
    setEmailHGIndo("");
    setNomorTelepon("");
    setError(null);
    setSuccess(null);
    setConfirmDelete(false);
  }

  function closePanel() {
    setPanelMode("closed");
    setSelectedId(null);
    setNamaHGIndo("");
    setEmailHGIndo("");
    setNomorTelepon("");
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

    if (!namaHGIndo.trim() || !emailHGIndo.trim()) {
      setError("Data wajib (nama dan email) tidak lengkap.");
      return;
    }

    setSaving(true);
    try {
      const url = selectedId
        ? `/api/master/hgindo-agents/${encodeURIComponent(selectedId)}`
        : "/api/master/hgindo-agents";
      const method = selectedId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namaHGIndo: namaHGIndo.trim(),
          emailHGIndo: emailHGIndo.trim(),
          nomorTelepon: nomorTelepon.trim(),
        }),
      });

      const body = (await res.json()) as {
        data?: HGIndoAgent;
        error?: string;
      };
      if (!res.ok || !body.data) {
        setError(body.error || "Gagal menyimpan data agen HGINDO.");
        return;
      }

      const saved = body.data;
      if (selectedId) {
        setAgents((prev) =>
          prev.map((a) =>
            a.idAgentHGIndo === saved.idAgentHGIndo ? saved : a
          )
        );
        setSuccess(`Perubahan untuk ${saved.idAgentHGIndo} berhasil disimpan.`);
      } else {
        setAgents((prev) => [...prev, saved]);
        selectAgent(saved);
        setSuccess(
          `Agen HGINDO baru ${saved.idAgentHGIndo} berhasil ditambahkan.`
        );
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
        `/api/master/hgindo-agents/${encodeURIComponent(selectedId)}`,
        { method: "DELETE" }
      );
      const body = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok) {
        setError(body.error || "Gagal menghapus data agen HGINDO.");
        setConfirmDelete(false);
        return;
      }

      setAgents((prev) => prev.filter((a) => a.idAgentHGIndo !== selectedId));
      closePanel();
      setSuccess(`Agen HGINDO ${selectedId} berhasil dihapus.`);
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
          <h1>Data Agen HGINDO</h1>
          <p className="sub">
            Staf HGIndo yang dapat membuat booking dan mengirim notifikasi.
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn p" onClick={startCreate}>
            <Plus size={14} strokeWidth={2} aria-hidden="true" />
            <span>Tambah agen</span>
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
              {filtered.length} agen HGINDO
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
                      Tidak ada data agen HGINDO yang cocok.
                    </td>
                  </tr>
                ) : (
                  filtered.map((a) => {
                    const isSel =
                      panelMode === "edit" && selectedId === a.idAgentHGIndo;
                    return (
                      <tr
                        key={a.idAgentHGIndo}
                        className={`clickable${isSel ? " sel" : ""}`}
                        onClick={() => selectAgent(a)}
                      >
                        <td>
                          <span className="mono">{a.idAgentHGIndo}</span>
                        </td>
                        <td>
                          {isSel ? <b>{a.namaHGIndo}</b> : a.namaHGIndo}{" "}
                          {a.idAgentHGIndo === currentAgentId && (
                            <span
                              className="tag ok"
                              style={{ marginLeft: "6px" }}
                            >
                              Anda
                            </span>
                          )}
                        </td>
                        <td>{a.emailHGIndo}</td>
                        <td>{a.nomorTelepon}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Klik baris untuk mengubah atau menghapus data agen HGINDO, atau
            tekan &ldquo;Tambah agen&rdquo; untuk mendaftarkan agen baru.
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
                  ? `Ubah agen · ${selectedId}`
                  : "Tambah agen"}
              </h2>
              <button
                type="button"
                className="btn icon-btn sm"
                onClick={closePanel}
                title="Tutup formulir"
                aria-label="Tutup formulir agen HGINDO"
              >
                <X size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>

            {error && <div className="alert">{error}</div>}
            {success && <div className="alert s">{success}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <div className="f">
                <label htmlFor="hga-nama">Nama</label>
                <input
                  id="hga-nama"
                  type="text"
                  value={namaHGIndo}
                  onChange={(e) => setNamaHGIndo(e.target.value)}
                  placeholder="Nama lengkap"
                />
              </div>

              <div className="f">
                <label htmlFor="hga-email">Email</label>
                <input
                  id="hga-email"
                  type="email"
                  value={emailHGIndo}
                  onChange={(e) => setEmailHGIndo(e.target.value)}
                  placeholder="nama@hgindo.co.id"
                />
                <div className="hint">
                  Dicocokkan otomatis dengan akun login agen HGINDO.
                </div>
              </div>

              <div className="f">
                <label htmlFor="hga-telp">Nomor telepon</label>
                <input
                  id="hga-telp"
                  type="text"
                  value={nomorTelepon}
                  onChange={(e) => setNomorTelepon(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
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
                {panelMode === "edit" &&
                  selectedId &&
                  selectedId !== currentAgentId &&
                  !confirmDelete && (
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
