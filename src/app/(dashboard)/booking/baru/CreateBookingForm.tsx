"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Customer, Moda, Shipment } from "@/types/database";

interface CreateBookingFormProps {
  customers: Customer[];
}

const DEFAULT_SEA_POL = "Tanjung Priok, Jakarta (IDJKT)";
const DEFAULT_AIR_POL = "Soekarno-Hatta, Jakarta (IDCGK)";

export function CreateBookingForm({ customers }: CreateBookingFormProps) {
  const router = useRouter();

  const [idCustomer, setIdCustomer] = useState(
    customers[0]?.idCustomer ?? ""
  );
  const [moda, setModa] = useState<Moda>("SEA");
  const [nomorAWB, setNomorAWB] = useState("");
  const [nomorBL, setNomorBL] = useState("");
  const [carrierName, setCarrierName] = useState("");
  const [portOfLoading, setPortOfLoading] = useState(DEFAULT_SEA_POL);
  const [portOfDischarge, setPortOfDischarge] = useState("");
  const [transitLocation, setTransitLocation] = useState("");
  const [freeTimeDays, setFreeTimeDays] = useState("7");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleModaChange(nextModa: Moda) {
    setModa(nextModa);
    // Otomatis sesuaikan default Port of Loading bila pengguna belum mengubahnya manual
    if (nextModa === "AIR" && portOfLoading === DEFAULT_SEA_POL) {
      setPortOfLoading(DEFAULT_AIR_POL);
    } else if (nextModa === "SEA" && portOfLoading === DEFAULT_AIR_POL) {
      setPortOfLoading(DEFAULT_SEA_POL);
    }
  }

  // Pemeriksaan kelengkapan real-time sesuai panel kanan 07-booking-buat-baru.html
  const checks = [
    { label: "Customer dipilih", ok: Boolean(idCustomer.trim()) },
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
          moda,
          nomorAWB: moda === "AIR" ? nomorAWB.trim() || undefined : undefined,
          nomorBL: moda === "SEA" ? nomorBL.trim() || undefined : undefined,
          carrierName: carrierName.trim(),
          portOfLoading: portOfLoading.trim(),
          portOfDischarge: portOfDischarge.trim(),
          transitLocation: transitLocation.trim() || undefined,
          freeTimeDays: Number(freeTimeDays),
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
          <h1>Buat Booking Baru</h1>
          <p className="sub">
            Isi data rute dan moda. Status awal otomatis &ldquo;Booking
            Dibuat&rdquo;.
          </p>
        </div>
        <div className="row" />
      </div>

      <div className="split">
        <form onSubmit={handleSubmit} noValidate>
          {error && <div className="alert">{error}</div>}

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
              <input
                id="bk-carrier"
                type="text"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                placeholder={
                  moda === "SEA"
                    ? "Nama pelayaran (mis. Maersk, Hapag-Lloyd)"
                    : "Nama maskapai (mis. Garuda Cargo, SQ Cargo)"
                }
              />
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
              <input
                id="bk-pol"
                type="text"
                value={portOfLoading}
                onChange={(e) => setPortOfLoading(e.target.value)}
                placeholder="Pelabuhan / bandara asal"
              />
            </div>

            <div className="f">
              <label htmlFor="bk-pod">
                Port of discharge<span className="req">*</span>
              </label>
              <input
                id="bk-pod"
                type="text"
                value={portOfDischarge}
                onChange={(e) => setPortOfDischarge(e.target.value)}
                placeholder={
                  moda === "SEA" ? "Pelabuhan tujuan" : "Bandara tujuan"
                }
              />
            </div>

            <div className="f">
              <div className="field-head">
                <label htmlFor="bk-transit">Lokasi transit</label>
                <span className="opt-tag">Opsional</span>
              </div>
              <input
                id="bk-transit"
                type="text"
                value={transitLocation}
                onChange={(e) => setTransitLocation(e.target.value)}
                placeholder="Mis. Singapura (SGSIN)"
              />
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

          <div className="row">
            <button type="submit" className="btn p" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan booking"}
            </button>
            <Link className="btn" href="/booking">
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
