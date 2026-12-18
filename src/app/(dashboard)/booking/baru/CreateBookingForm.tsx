"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Customer, Moda, OverseasAgent, Shipment } from "@/types/database";

interface CreateBookingFormProps {
  customers: Customer[];
  overseasAgents: OverseasAgent[];
}

const DEFAULT_SEA_POL = "Tanjung Priok, Jakarta (IDJKT)";
const DEFAULT_AIR_POL = "Soekarno-Hatta, Jakarta (IDCGK)";
const CUSTOM_OPTION = "__CUSTOM__";

const SEA_CARRIERS = [
  "Maersk Line",
  "Hapag-Lloyd Indonesia",
  "MSC Indonesia",
  "CMA CGM",
  "ONE (Ocean Network Express)",
  "Evergreen Line",
  "COSCO Shipping",
  "OOCL",
  "Oceanic Line Indonesia",
  "PIL (Pacific International Lines)",
];

const AIR_CARRIERS = [
  "Garuda Indonesia Cargo",
  "Singapore Airlines Cargo",
  "Cathay Pacific Cargo",
  "Emirates SkyCargo",
  "Qatar Airways Cargo",
  "Korean Air Cargo",
  "ANA Cargo",
  "Lufthansa Cargo",
  "DHL Aviation",
  "FedEx Express",
];

const SEA_ORIGIN_PORTS = [
  "Tanjung Priok, Jakarta (IDJKT)",
  "Tanjung Perak, Surabaya (IDSUB)",
  "Belawan, Medan (IDBLW)",
  "Tanjung Emas, Semarang (IDSRG)",
  "Makassar (IDMAK)",
  "Batam (IDBTH)",
  "Singapore (SGSIN)",
  "Shanghai (CNSHA)",
  "Hong Kong (HKHKG)",
  "Rotterdam (NLRTM)",
  "Hamburg (DEHAM)",
  "Los Angeles (USLAX)",
];

const SEA_DESTINATION_PORTS = [
  "Singapore (SGSIN)",
  "Rotterdam (NLRTM)",
  "Hamburg (DEHAM)",
  "Los Angeles (USLAX)",
  "Long Beach (USLGB)",
  "Hong Kong (HKHKG)",
  "Shanghai (CNSHA)",
  "Port Klang (MYPKG)",
  "Busan (KRPUS)",
  "Tokyo (JPTYO)",
  "Sydney (AUSYD)",
  "Dubai Jebel Ali (AEJEA)",
  "Tanjung Priok, Jakarta (IDJKT)",
  "Tanjung Perak, Surabaya (IDSUB)",
];

const SEA_TRANSIT_PORTS = [
  "Singapura (SGSIN)",
  "Hong Kong (HKHKG)",
  "Port Klang (MYPKG)",
  "Tanjung Pelepas (MYTPP)",
  "Busan (KRPUS)",
  "Dubai Jebel Ali (AEJEA)",
  "Colombo (LKCMB)",
  "Rotterdam (NLRTM)",
];

const AIR_ORIGIN_PORTS = [
  "Soekarno-Hatta, Jakarta (IDCGK)",
  "Juanda, Surabaya (IDSUB)",
  "Ngurah Rai, Bali (IDDPS)",
  "Kualanamu, Medan (IDKNO)",
  "Changi Airport, Singapura (SIN)",
  "Hong Kong Intl (HKG)",
  "Tokyo Narita (JPNRT)",
  "Sydney (AUSYD)",
];

const AIR_DESTINATION_PORTS = [
  "Changi Airport, Singapura (SIN)",
  "Sydney (AUSYD)",
  "Tokyo Narita (JPNRT)",
  "Hong Kong Intl (HKG)",
  "Schiphol, Amsterdam (AMS)",
  "Frankfurt Airport (FRA)",
  "Los Angeles Intl (LAX)",
  "Incheon, Seoul (ICN)",
  "Dubai Intl (DXB)",
  "Soekarno-Hatta, Jakarta (IDCGK)",
  "Juanda, Surabaya (IDSUB)",
];

const AIR_TRANSIT_PORTS = [
  "Singapura (SIN)",
  "Hong Kong (HKG)",
  "Kuala Lumpur (KUL)",
  "Dubai Intl (DXB)",
  "Doha Hamad (DOH)",
  "Tokyo Narita (JPNRT)",
  "Incheon, Seoul (ICN)",
];

export function CreateBookingForm({
  customers,
  overseasAgents,
}: CreateBookingFormProps) {
  const router = useRouter();

  const [idCustomer, setIdCustomer] = useState(
    customers[0]?.idCustomer ?? ""
  );
  const [idAgent, setIdAgent] = useState("");
  const [moda, setModa] = useState<Moda>("SEA");
  const [nomorAWB, setNomorAWB] = useState("");
  const [nomorBL, setNomorBL] = useState("");
  const [carrierName, setCarrierName] = useState("");
  const [carrierCustomMode, setCarrierCustomMode] = useState(false);
  const [portOfLoading, setPortOfLoading] = useState(DEFAULT_SEA_POL);
  const [polCustomMode, setPolCustomMode] = useState(false);
  const [portOfDischarge, setPortOfDischarge] = useState("");
  const [podCustomMode, setPodCustomMode] = useState(false);
  const [transitLocation, setTransitLocation] = useState("");
  const [transitCustomMode, setTransitCustomMode] = useState(false);
  const [freeTimeDays, setFreeTimeDays] = useState("7");
  const [autoSendConfirmation, setAutoSendConfirmation] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCustomer = customers.find((c) => c.idCustomer === idCustomer) ?? null;

  const carrierOptions = moda === "SEA" ? SEA_CARRIERS : AIR_CARRIERS;
  const originOptions = moda === "SEA" ? SEA_ORIGIN_PORTS : AIR_ORIGIN_PORTS;
  const destinationOptions =
    moda === "SEA" ? SEA_DESTINATION_PORTS : AIR_DESTINATION_PORTS;
  const transitOptions = moda === "SEA" ? SEA_TRANSIT_PORTS : AIR_TRANSIT_PORTS;

  function handleModaChange(nextModa: Moda) {
    setModa(nextModa);
    const nextCarriers = nextModa === "SEA" ? SEA_CARRIERS : AIR_CARRIERS;
    const nextOrigins =
      nextModa === "SEA" ? SEA_ORIGIN_PORTS : AIR_ORIGIN_PORTS;
    const nextDests =
      nextModa === "SEA" ? SEA_DESTINATION_PORTS : AIR_DESTINATION_PORTS;
    const nextTransits =
      nextModa === "SEA" ? SEA_TRANSIT_PORTS : AIR_TRANSIT_PORTS;

    if (!carrierCustomMode && carrierName && !nextCarriers.includes(carrierName)) {
      setCarrierName("");
    }
    if (!polCustomMode && !nextOrigins.includes(portOfLoading)) {
      setPortOfLoading(nextModa === "AIR" ? DEFAULT_AIR_POL : DEFAULT_SEA_POL);
    }
    if (!podCustomMode && portOfDischarge && !nextDests.includes(portOfDischarge)) {
      setPortOfDischarge("");
    }
    if (
      !transitCustomMode &&
      transitLocation &&
      !nextTransits.includes(transitLocation)
    ) {
      setTransitLocation("");
    }
  }

  // Pemeriksaan kelengkapan real-time sesuai panel kanan 07-booking-buat-baru.html
  const checks = [
    { label: "Customer dipilih", ok: Boolean(idCustomer.trim()) },
    {
      label: idAgent.trim()
        ? "Agen luar negeri dipilih"
        : "Agen luar negeri belum dipilih",
      ok: Boolean(idAgent.trim()),
    },
    { label: "Moda terisi", ok: moda === "AIR" || moda === "SEA" },
    {
      label: carrierName.trim() ? "Carrier terisi" : "Carrier belum diisi",
      ok: Boolean(carrierName.trim()),
    },
    {
      label: portOfLoading.trim()
        ? "Port of loading terisi"
        : "Port of loading belum diisi",
      ok: Boolean(portOfLoading.trim()),
    },
    {
      label: portOfDischarge.trim()
        ? "Port of discharge terisi"
        : "Port of discharge belum diisi",
      ok: Boolean(portOfDischarge.trim()),
    },
    {
      label:
        freeTimeDays !== "" && Number(freeTimeDays) >= 0
          ? "Free time valid"
          : "Free time belum valid",
      ok:
        freeTimeDays !== "" &&
        Number.isInteger(Number(freeTimeDays)) &&
        Number(freeTimeDays) >= 0,
    },
  ];

  const completedCount = checks.filter((c) => c.ok).length;
  const allComplete = completedCount === checks.length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!allComplete) {
      setError("Data rute/moda belum lengkap. Booking tidak dapat disimpan.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idCustomer,
          idAgent,
          moda,
          nomorAWB: moda === "AIR" ? nomorAWB.trim() || undefined : undefined,
          nomorBL: moda === "SEA" ? nomorBL.trim() || undefined : undefined,
          carrierName: carrierName.trim(),
          portOfLoading: portOfLoading.trim(),
          portOfDischarge: portOfDischarge.trim(),
          transitLocation: transitLocation.trim() || undefined,
          freeTimeDays: Number(freeTimeDays),
          sendConfirmationEmail: autoSendConfirmation,
        }),
      });

      const body = (await res.json()) as {
        data?: { shipment: Shipment };
        error?: string;
      };

      if (!res.ok || !body.data?.shipment) {
        setError(body.error || "Gagal menyimpan booking.");
        return;
      }

      router.push(`/booking/${body.data.shipment.idShipment}?created=1`);
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi saat menyimpan booking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="top">
        <div>
          <h1>Add Shipment Booking</h1>
          <p className="sub">
            Isi data rute, moda, dan agen luar negeri. Booking baru otomatis
            terkonfirmasi dan mengirimkan email konfirmasi ke customer.
          </p>
        </div>
        <div className="row" />
      </div>

      <div className="split">
        <form onSubmit={handleSubmit} noValidate>
          {error && <div className="alert">{error}</div>}

          <div className="g2">
            <div className="f">
              <label htmlFor="bk-customer">
                Customer<span className="req">*</span>
              </label>
              <select
                id="bk-customer"
                value={idCustomer}
                onChange={(e) => setIdCustomer(e.target.value)}
              >
                {customers.length === 0 ? (
                  <option value="">Belum ada customer</option>
                ) : (
                  customers.map((c) => (
                    <option key={c.idCustomer} value={c.idCustomer}>
                      {c.nama} ({c.idCustomer})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="f">
              <label htmlFor="bk-agent">
                Agen Luar Negeri<span className="req">*</span>
              </label>
              <select
                id="bk-agent"
                value={idAgent}
                onChange={(e) => setIdAgent(e.target.value)}
                required
              >
                <option value="">-- Pilih agen luar negeri --</option>
                {overseasAgents.map((a) => (
                  <option key={a.idAgent} value={a.idAgent}>
                    {a.nameAgent} · {a.namaPerusahaan} ({a.negara})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="g2">
            <div className="f">
              <label>
                Moda<span className="req">*</span>
              </label>
              <div
                className="moda-toggle"
                role="radiogroup"
                aria-label="Pilih moda pengiriman"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={moda === "SEA"}
                  className={moda === "SEA" ? "on" : ""}
                  onClick={() => handleModaChange("SEA")}
                >
                  SEA
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={moda === "AIR"}
                  className={moda === "AIR" ? "on" : ""}
                  onClick={() => handleModaChange("AIR")}
                >
                  AIR
                </button>
              </div>
            </div>

            <div className="f">
              <label htmlFor="bk-carrier">
                Carrier<span className="req">*</span>
              </label>
              <select
                id="bk-carrier"
                value={carrierCustomMode ? CUSTOM_OPTION : carrierName}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION) {
                    setCarrierCustomMode(true);
                    setCarrierName("");
                  } else {
                    setCarrierCustomMode(false);
                    setCarrierName(e.target.value);
                  }
                }}
              >
                <option value="">
                  {moda === "SEA"
                    ? "Pilih pelayaran (SEA)..."
                    : "Pilih maskapai kargo (AIR)..."}
                </option>
                {carrierOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>Lainnya (ketik manual)...</option>
              </select>
              {carrierCustomMode && (
                <input
                  type="text"
                  value={carrierName}
                  onChange={(e) => setCarrierName(e.target.value)}
                  placeholder={
                    moda === "SEA"
                      ? "Ketik nama pelayaran lainnya"
                      : "Ketik nama maskapai kargo lainnya"
                  }
                  style={{ marginTop: "6px" }}
                />
              )}
            </div>

            <div className={`f${moda !== "SEA" ? " field-muted" : ""}`}>
              <div className="field-head">
                <label htmlFor="bk-bl">Nomor BL</label>
                <span className="opt-tag">
                  {moda === "SEA" ? "Opsional" : "Khusus SEA"}
                </span>
              </div>
              <input
                id="bk-bl"
                type="text"
                value={nomorBL}
                onChange={(e) => setNomorBL(e.target.value)}
                placeholder="HLCUJKT261104412"
                disabled={moda !== "SEA"}
              />
            </div>

            <div className={`f${moda !== "AIR" ? " field-muted" : ""}`}>
              <div className="field-head">
                <label htmlFor="bk-awb">Nomor AWB</label>
                <span className="opt-tag">
                  {moda === "AIR" ? "Opsional" : "Khusus AIR"}
                </span>
              </div>
              <input
                id="bk-awb"
                type="text"
                value={nomorAWB}
                onChange={(e) => setNomorAWB(e.target.value)}
                placeholder="176-48203915"
                disabled={moda !== "AIR"}
              />
            </div>

            <div className="f">
              <label htmlFor="bk-pol">
                Port of loading<span className="req">*</span>
              </label>
              <select
                id="bk-pol"
                value={polCustomMode ? CUSTOM_OPTION : portOfLoading}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION) {
                    setPolCustomMode(true);
                    setPortOfLoading("");
                  } else {
                    setPolCustomMode(false);
                    setPortOfLoading(e.target.value);
                  }
                }}
              >
                <option value="">
                  {moda === "SEA"
                    ? "Pilih pelabuhan asal..."
                    : "Pilih bandara asal..."}
                </option>
                {originOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>Lainnya (ketik manual)...</option>
              </select>
              {polCustomMode && (
                <input
                  type="text"
                  value={portOfLoading}
                  onChange={(e) => setPortOfLoading(e.target.value)}
                  placeholder={
                    moda === "SEA"
                      ? "Ketik nama pelabuhan asal (mis. Panjang, Lampung)"
                      : "Ketik nama bandara asal"
                  }
                  style={{ marginTop: "6px" }}
                />
              )}
            </div>

            <div className="f">
              <label htmlFor="bk-pod">
                Port of discharge<span className="req">*</span>
              </label>
              <select
                id="bk-pod"
                value={podCustomMode ? CUSTOM_OPTION : portOfDischarge}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION) {
                    setPodCustomMode(true);
                    setPortOfDischarge("");
                  } else {
                    setPodCustomMode(false);
                    setPortOfDischarge(e.target.value);
                  }
                }}
              >
                <option value="">
                  {moda === "SEA"
                    ? "Pilih pelabuhan tujuan..."
                    : "Pilih bandara tujuan..."}
                </option>
                {destinationOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>Lainnya (ketik manual)...</option>
              </select>
              {podCustomMode && (
                <input
                  type="text"
                  value={portOfDischarge}
                  onChange={(e) => setPortOfDischarge(e.target.value)}
                  placeholder={
                    moda === "SEA"
                      ? "Ketik nama pelabuhan tujuan"
                      : "Ketik nama bandara tujuan"
                  }
                  style={{ marginTop: "6px" }}
                />
              )}
            </div>

            <div className="f">
              <div className="field-head">
                <label htmlFor="bk-transit">Lokasi transit</label>
                <span className="opt-tag">Opsional</span>
              </div>
              <select
                id="bk-transit"
                value={transitCustomMode ? CUSTOM_OPTION : transitLocation}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION) {
                    setTransitCustomMode(true);
                    setTransitLocation("");
                  } else {
                    setTransitCustomMode(false);
                    setTransitLocation(e.target.value);
                  }
                }}
              >
                <option value="">Tidak ada transit (Direct)</option>
                {transitOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>Lainnya (ketik manual)...</option>
              </select>
              {transitCustomMode && (
                <input
                  type="text"
                  value={transitLocation}
                  onChange={(e) => setTransitLocation(e.target.value)}
                  placeholder="Ketik pelabuhan / bandara transit"
                  style={{ marginTop: "6px" }}
                />
              )}
            </div>

            <div className="f">
              <label htmlFor="bk-ft">
                Free time (hari)<span className="req">*</span>
              </label>
              <input
                id="bk-ft"
                type="number"
                min={0}
                value={freeTimeDays}
                onChange={(e) => setFreeTimeDays(e.target.value)}
              />
              <div className="hint">
                Batas bebas biaya penumpukan di pelabuhan tujuan.
              </div>
            </div>
          </div>

          <label
            htmlFor="bk-auto-confirm-email"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              padding: "12px 14px",
              marginBottom: "16px",
              borderRadius: "8px",
              border: "1px solid var(--bd)",
              background: "var(--s2)",
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            <input
              id="bk-auto-confirm-email"
              type="checkbox"
              checked={autoSendConfirmation}
              onChange={(e) => setAutoSendConfirmation(e.target.checked)}
              style={{
                width: "16px",
                height: "16px",
                marginTop: "2px",
                flexShrink: 0,
                accentColor: "var(--ac)",
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                className="row"
                style={{
                  justifyContent: "space-between",
                  gap: "8px",
                  marginBottom: "4px",
                }}
              >
                <span style={{ fontSize: "13px", fontWeight: 600 }}>
                  Otomatis kirim email Konfirmasi Booking ke Customer
                </span>
                <span className={autoSendConfirmation ? "tag ok" : "tag"}>
                  {autoSendConfirmation ? "Aktif" : "Nonaktif"}
                </span>
              </div>
              <div
                className="mu"
                style={{
                  fontSize: "12.5px",
                  lineHeight: 1.5,
                  opacity: autoSendConfirmation ? 1 : 0.65,
                }}
              >
                Penerima:{" "}
                <span className="mono" style={{ color: "var(--t)" }}>
                  {selectedCustomer?.email || "—"}
                </span>{" "}
                · Tahap: <b style={{ color: "var(--t)" }}>Booking (TPL-001)</b>{" "}
                + tautan tracking publik.
              </div>
            </div>
          </label>

          <div className="row" style={{ gap: "10px", alignItems: "center" }}>
            <button
              type="submit"
              className="btn p"
              disabled={saving}
              style={{
                padding: "12px 26px",
                fontSize: "15px",
                fontWeight: 600,
                minHeight: "44px",
              }}
            >
              {saving
                ? autoSendConfirmation
                  ? "Membuat & mengirim..."
                  : "Membuat booking..."
                : "Buat Booking"}
            </button>
            <Link className="btn" href="/booking" style={{ minHeight: "44px", display: "inline-flex", alignItems: "center" }}>
              Batal
            </Link>
          </div>
        </form>

        <div className="pane">
          <div
            className="row"
            style={{ justifyContent: "space-between", marginBottom: "12px" }}
          >
            <h2 style={{ margin: 0 }}>Pemeriksaan</h2>
            <span className="mono mu">
              {completedCount} / {checks.length}
            </span>
          </div>

          <ul className="tl">
            {checks.map((item) => (
              <li key={item.label} className={item.ok ? "d" : "c"}>
                {item.label}
              </li>
            ))}
          </ul>

          {allComplete ? (
            <div className="alert s">
              Data rute dan moda lengkap. Booking siap disimpan.
            </div>
          ) : (
            <div className="alert w">
              Data rute/moda belum lengkap. Booking tidak dapat disimpan.
            </div>
          )}

          <p className="hint">
            Nomor booking unik (format{" "}
            <span className="mono">SHP-YYYY-0001</span>) dibuat otomatis setelah
            data disimpan.
          </p>
        </div>
      </div>
    </div>
  );
}
