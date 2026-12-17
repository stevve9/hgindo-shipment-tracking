"use client";

import { useMemo, useState } from "react";
import {
  EMAIL_TEMPLATE_STAGES,
  findInvalidPlaceholders,
  VALID_EMAIL_PLACEHOLDERS,
} from "@/lib/constants";
import type { EmailTemplate, EmailTemplateStage } from "@/types/database";

interface EmailTemplateClientProps {
  initialTemplates: EmailTemplate[];
  initialStage?: EmailTemplateStage;
}

const SAMPLE_PLACEHOLDER_VALUES: Record<string, string> = {
  "{{nama_customer}}": "PT Sinar Mulia Tekstil",
  "{{nomor_booking}}": "SHP-2026-0001",
  "{{rute}}": "Tanjung Priok (IDJKT) → Rotterdam (NLRTM)",
  "{{eta}}": "16 Des 2026",
  "{{nomor_awb_bl}}": "HLCUJKT261104412",
  "{{lokasi}}": "Singapura (SGSIN)",
};

function renderSampleText(raw: string): string {
  let out = raw;
  for (const [token, val] of Object.entries(SAMPLE_PLACEHOLDER_VALUES)) {
    out = out.split(token).join(val);
  }
  return out;
}

export function EmailTemplateClient({
  initialTemplates,
  initialStage,
}: EmailTemplateClientProps) {
  const [templates, setTemplates] = useState<EmailTemplate[]>(initialTemplates);

  const stageMatched = initialStage
    ? initialTemplates.find((t) => t.tahapanStatus === initialStage) ?? null
    : null;
  const openCreateForStage = Boolean(initialStage && !stageMatched);

  const initialSelected = openCreateForStage
    ? null
    : stageMatched ??
      initialTemplates.find((t) => t.tahapanStatus === "Departure") ??
      initialTemplates[0] ??
      null;

  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelected?.idTemplate ?? null
  );
  const [namaTemplate, setNamaTemplate] = useState(
    openCreateForStage && initialStage === "High-Risk Alert"
      ? "Peringatan Risiko Demurrage (High-Risk)"
      : initialSelected?.namaTemplate ?? ""
  );
  const [tahapanStatus, setTahapanStatus] = useState<EmailTemplateStage>(
    openCreateForStage && initialStage
      ? initialStage
      : initialSelected?.tahapanStatus ?? "Departure"
  );
  const [emailSubject, setEmailSubject] = useState(
    openCreateForStage && initialStage === "High-Risk Alert"
      ? "[PENTING · HGINDO] Peringatan Risiko Demurrage · {{nomor_booking}}"
      : initialSelected?.emailSubject ?? ""
  );
  const [emailBody, setEmailBody] = useState(
    openCreateForStage && initialStage === "High-Risk Alert"
      ? "Yth. {{nama_customer}},\n\nPeringatan dini: shipment Anda {{nomor_booking}} ({{nomor_awb_bl}}) pada rute {{rute}} terdeteksi memiliki risiko demurrage tinggi dan mendekati batas akhir free time storage di {{lokasi}}.\nEstimasi ETA: {{eta}}\n\nMohon segera mempercepat proses pengambilan dokumen dan customs clearance agar terhindar dari biaya penumpukan tambahan."
      : initialSelected?.emailBody ?? ""
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const invalidPlaceholders = useMemo(
    () => findInvalidPlaceholders(`${emailSubject}\n${emailBody}`),
    [emailSubject, emailBody]
  );

  const availableUnusedStages = useMemo(() => {
    const used = new Set(templates.map((t) => t.tahapanStatus));
    return EMAIL_TEMPLATE_STAGES.filter((s) => !used.has(s));
  }, [templates]);

  const sampleSubject = useMemo(
    () => renderSampleText(emailSubject),
    [emailSubject]
  );
  const sampleBody = useMemo(() => renderSampleText(emailBody), [emailBody]);

  function selectTemplate(tpl: EmailTemplate) {
    setSelectedId(tpl.idTemplate);
    setNamaTemplate(tpl.namaTemplate);
    setTahapanStatus(tpl.tahapanStatus);
    setEmailSubject(tpl.emailSubject);
    setEmailBody(tpl.emailBody);
    setError(null);
    setSuccess(null);
  }

  function startCreate() {
    setSelectedId(null);
    setNamaTemplate("");
    setTahapanStatus(availableUnusedStages[0] ?? "Departure");
    setEmailSubject("");
    setEmailBody("");
    setError(null);
    setSuccess(null);
  }

  function handleCancel() {
    if (selectedId) {
      const current = templates.find((t) => t.idTemplate === selectedId);
      if (current) {
        selectTemplate(current);
        return;
      }
    }
    if (templates[0]) {
      selectTemplate(templates[0]);
    }
  }

  function insertPlaceholder(token: string) {
    setEmailBody((prev) => (prev ? `${prev} ${token}` : token));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (invalidPlaceholders.length > 0) {
      setError(
        `Placeholder ${invalidPlaceholders.join(", ")} tidak dikenal. Gunakan hanya placeholder baku.`
      );
      return;
    }

    setSaving(true);
    try {
      const url = selectedId
        ? `/api/email/templates/${encodeURIComponent(selectedId)}`
        : "/api/email/templates";
      const method = selectedId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namaTemplate,
          tahapanStatus,
          emailSubject,
          emailBody,
        }),
      });

      const body = (await res.json()) as {
        data?: EmailTemplate;
        error?: string;
      };

      if (!res.ok || !body.data) {
        setError(body.error || "Gagal menyimpan template email.");
        return;
      }

      const saved = body.data;
      if (selectedId) {
        setTemplates((prev) =>
          prev.map((t) => (t.idTemplate === saved.idTemplate ? saved : t))
        );
        setSuccess(
          `Template "${saved.namaTemplate}" (${saved.idTemplate}) berhasil diperbarui.`
        );
      } else {
        setTemplates((prev) => [...prev, saved]);
        selectTemplate(saved);
        setSuccess(
          `Template baru "${saved.namaTemplate}" (${saved.idTemplate}) berhasil dibuat.`
        );
      }
    } catch {
      setError("Terjadi gangguan koneksi saat menyimpan template.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="top">
        <div>
          <h1>Template Email</h1>
          <p className="sub">
            Satu template per tahapan status. Placeholder harus sesuai daftar
            baku.
          </p>
        </div>
        <div className="row">
          {availableUnusedStages.length > 0 ? (
            <button type="button" className="btn p" onClick={startCreate}>
              Template baru
            </button>
          ) : (
            <span className="mode-badge" style={{ padding: "5px 10px", fontSize: "12px" }}>
              {templates.length} / {EMAIL_TEMPLATE_STAGES.length} tahap terisi
            </span>
          )}
        </div>
      </div>

      <div className="split">
        <div>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama template</th>
                  <th>Tahapan</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((tpl) => {
                  const isSel = selectedId === tpl.idTemplate;
                  return (
                    <tr
                      key={tpl.idTemplate}
                      className={`clickable${isSel ? " sel" : ""}`}
                      onClick={() => selectTemplate(tpl)}
                    >
                      <td className="mono">{tpl.idTemplate}</td>
                      <td>
                        {isSel ? <b>{tpl.namaTemplate}</b> : tpl.namaTemplate}
                      </td>
                      <td>{tpl.tahapanStatus}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Klik baris untuk mengubah subjek atau isi template tahapan tersebut.
          </p>

          <h2>Pratinjau cepat (contoh data)</h2>
          <div className="mail-card">
            <div className="mail-head">
              <span className="mail-head-label">Subjek</span>
              <b>{sampleSubject || "—"}</b>
            </div>
            <div className="mail-body">{sampleBody || "—"}</div>
          </div>
        </div>

        <div className="pane">
          <h2 style={{ marginTop: 0 }}>
            {selectedId ? `Ubah template · ${selectedId}` : "Template baru"}
          </h2>

          {error && <div className="alert">{error}</div>}
          {success && <div className="alert s">{success}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="f">
              <label htmlFor="tpl-name">Nama template</label>
              <input
                id="tpl-name"
                type="text"
                value={namaTemplate}
                onChange={(e) => setNamaTemplate(e.target.value)}
                placeholder="Contoh: Pre-Alert Keberangkatan"
              />
            </div>

            <div className="f">
              <label htmlFor="tpl-stage">Tahapan status</label>
              <select
                id="tpl-stage"
                value={tahapanStatus}
                onChange={(e) =>
                  setTahapanStatus(e.target.value as EmailTemplateStage)
                }
              >
                {EMAIL_TEMPLATE_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="f">
              <label htmlFor="tpl-subject">Subjek</label>
              <input
                id="tpl-subject"
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="[HGINDO] Pre-Alert · {{nomor_booking}}"
              />
            </div>

            <div className="f">
              <label htmlFor="tpl-body">Isi email</label>
              <textarea
                id="tpl-body"
                style={{ minHeight: "190px" }}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Yth. {{nama_customer}}, ..."
              />
            </div>

            <p className="hint" style={{ margin: "-6px 0 14px", lineHeight: 2 }}>
              Placeholder valid (klik untuk sisipkan):{" "}
              {VALID_EMAIL_PLACEHOLDERS.map((token) => (
                <button
                  key={token}
                  type="button"
                  className="chip"
                  onClick={() => insertPlaceholder(token)}
                  style={{ cursor: "pointer", marginRight: "4px" }}
                >
                  {token}
                </button>
              ))}
            </p>

            {invalidPlaceholders.length > 0 && (
              <div className="alert">
                Placeholder{" "}
                {invalidPlaceholders.map((tok, i) => (
                  <span key={tok}>
                    {i > 0 ? ", " : ""}
                    <span className="chip">{tok}</span>
                  </span>
                ))}{" "}
                tidak dikenal.
              </div>
            )}

            <div className="row">
              <button type="submit" className="btn p" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan template"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleCancel}
                disabled={saving}
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
