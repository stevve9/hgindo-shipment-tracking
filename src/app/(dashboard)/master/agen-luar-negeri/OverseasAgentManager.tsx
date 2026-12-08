"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { OverseasAgent } from "@/types/database";

interface OverseasAgentManagerProps {
  initialAgents: OverseasAgent[];
}

export function OverseasAgentManager({
  initialAgents,
}: OverseasAgentManagerProps) {
  const [agents, setAgents] = useState<OverseasAgent[]>(initialAgents);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialAgents[0]?.idAgent ?? null
  );

  const initialSelected = initialAgents[0] ?? null;
  const [nameAgent, setNameAgent] = useState(initialSelected?.nameAgent ?? "");
  const [namaPerusahaan, setNamaPerusahaan] = useState(
    initialSelected?.namaPerusahaan ?? ""
  );
  const [negara, setNegara] = useState(initialSelected?.negara ?? "");
  const [email, setEmail] = useState(initialSelected?.email ?? "");

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.idAgent.toLowerCase().includes(q) ||
        a.nameAgent.toLowerCase().includes(q) ||
        a.namaPerusahaan.toLowerCase().includes(q) ||
        a.negara.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q)
    );
  }, [agents, search]);

  function selectAgent(a: OverseasAgent) {
    setSelectedId(a.idAgent);
    setNameAgent(a.nameAgent);
    setNamaPerusahaan(a.namaPerusahaan);
    setNegara(a.negara);
    setEmail(a.email);
    setError(null);
    setSuccess(null);
    setConfirmDelete(false);
  }

  function startCreate() {
    setSelectedId(null);
    setNameAgent("");
    setNamaPerusahaan("");
    setNegara("");
    setEmail("");
    setError(null);
    setSuccess(null);
    setConfirmDelete(false);
  }

  function handleCancel() {
    if (selectedId) {
      const current = agents.find((a) => a.idAgent === selectedId);
      if (current) {
        selectAgent(current);
        return;
      }
    }
    startCreate();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!nameAgent.trim() || !email.trim()) {
      setError("Data wajib (nama agen dan email) tidak lengkap.");
      return;
    }

    setSaving(true);
    try {
      const url = selectedId
        ? `/api/master/overseas-agents/${encodeURIComponent(selectedId)}`
        : "/api/master/overseas-agents";
      const method = selectedId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameAgent: nameAgent.trim(),
          namaPerusahaan: namaPerusahaan.trim(),
          negara: negara.trim(),
          email: email.trim(),
        }),
      });

      const body = (await res.json()) as {
        data?: OverseasAgent;
        error?: string;
      };
      if (!res.ok || !body.data) {
        setError(body.error || "Gagal menyimpan data agen luar negeri.");
        return;
      }

      const saved = body.data;
      if (selectedId) {
        setAgents((prev) =>
          prev.map((a) => (a.idAgent === saved.idAgent ? saved : a))
        );
        setSuccess(`Perubahan untuk ${saved.idAgent} berhasil disimpan.`);
      } else {
        setAgents((prev) => [...prev, saved]);
        selectAgent(saved);
        setSuccess(
          `Agen luar negeri baru ${saved.idAgent} berhasil ditambahkan.`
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
        `/api/master/overseas-agents/${encodeURIComponent(selectedId)}`,
        { method: "DELETE" }
      );
      const body = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok) {
        setError(body.error || "Gagal menghapus data agen luar negeri.");
        setConfirmDelete(false);
        return;
      }

      const remaining = agents.filter((a) => a.idAgent !== selectedId);
      setAgents(remaining);
      if (remaining[0]) {
        selectAgent(remaining[0]);
      } else {
        startCreate();
      }
      setSuccess(`Agen luar negeri ${selectedId} berhasil dihapus.`);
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
          <h1>Data Agen Luar Negeri</h1>
          <p className="sub">
            Mitra di negara tujuan yang ditugaskan ke shipment.
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn p" onClick={startCreate}>
            Tambah agen
          </button>
        </div>
      </div>

      <div className="split">
        <div>
          <div
            className="row"
            style={{ marginBottom: "12px", justifyContent: "space-between" }}
          >
            <div className="search-wrap">
              <Search size={14} strokeWidth={1.8} aria-hidden="true" />
              <input
                placeholder="Cari nama, perusahaan, atau negara"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span className="mu" style={{ fontSize: "12.5px" }}>
              {filtered.length} agen mitra
            </span>
          </div>

          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama agen</th>
                  <th>Perusahaan</th>
                  <th>Negara</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="mu">
                      Tidak ada data agen luar negeri yang cocok.
                    </td>
                  </tr>
                ) : (
                  filtered.map((a) => {
                    const isSel = selectedId === a.idAgent;
                    return (
                      <tr
                        key={a.idAgent}
                        className={`clickable${isSel ? " sel" : ""}`}
                        onClick={() => selectAgent(a)}
                      >
                        <td>
                          <span className="mono">{a.idAgent}</span>
                        </td>
                        <td>{isSel ? <b>{a.nameAgent}</b> : a.nameAgent}</td>
                        <td>{a.namaPerusahaan}</td>
                        <td>{a.negara}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Mitra tidak memiliki akses login sistem. Klik baris untuk mengubah
            atau menghapus.
          </p>
        </div>

        <div className="pane">
          <h2 style={{ marginTop: 0 }}>
            {selectedId ? `Ubah agen · ${selectedId}` : "Tambah agen"}
          </h2>

          {error && <div className="alert">{error}</div>}
          {success && <div className="alert s">{success}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="f">
              <label htmlFor="oa-nama">Nama agen</label>
              <input
                id="oa-nama"
                type="text"
                value={nameAgent}
                onChange={(e) => setNameAgent(e.target.value)}
                placeholder="Nama kontak penanggung jawab"
              />
            </div>

            <div className="f">
              <label htmlFor="oa-perusahaan">Nama perusahaan</label>
              <input
                id="oa-perusahaan"
                type="text"
                value={namaPerusahaan}
                onChange={(e) => setNamaPerusahaan(e.target.value)}
                placeholder="Nama perusahaan mitra forwarding"
              />
            </div>

            <div className="f">
              <label htmlFor="oa-negara">Negara</label>
              <input
                id="oa-negara"
                type="text"
                value={negara}
                onChange={(e) => setNegara(e.target.value)}
                placeholder="Contoh: Jerman, Singapura, Jepang"
              />
            </div>

            <div className="f">
              <label htmlFor="oa-email">Email</label>
              <input
                id="oa-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kontak@mitra.example"
              />
            </div>

            <div className="row">
              <button type="submit" className="btn p" disabled={saving}>
                {saving
                  ? "Menyimpan..."
                  : selectedId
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
              {selectedId && !confirmDelete && (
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

            {selectedId && confirmDelete && (
              <div className="alert w" style={{ marginTop: "14px" }}>
                Yakin ingin menghapus <b>{selectedId}</b>? Shipment yang
                ditugaskan ke agen ini akan dikosongkan penugasannya.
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
      </div>
    </div>
  );
}
