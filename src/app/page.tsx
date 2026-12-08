import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getCurrentAgent } from "@/lib/auth";

export default async function LandingPage() {
  const session = await getCurrentAgent();

  return (
    <div>
      <header className="landing-nav">
        <div
          className="landing-inner row"
          style={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <Link href="/" className="brand" style={{ padding: 0 }}>
            HGIndo
            <small>PT Hubungan Global Indonesia</small>
          </Link>

          <div className="row" style={{ alignItems: "center" }}>
            <Link href="/track" className="btn">
              Lacak Pengiriman
            </Link>
            {session ? (
              <Link href="/beranda" className="btn p">
                Buka Beranda ({session.agent.namaHGIndo})
              </Link>
            ) : (
              <Link href="/login" className="btn p">
                Masuk Agen
              </Link>
            )}
            <span className="nav-divider" aria-hidden="true" />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="landing-inner" style={{ paddingBottom: "64px" }}>
        <section className="landing-hero page-enter">
          <p className="mu" style={{ margin: "0 0 12px", fontSize: "13px" }}>
            Freight Forwarding · AIR &amp; SEA · EXPORT &amp; IMPORT
          </p>
          <h1>Sistem Pelacakan Shipment dan Pemantauan Demurrage PT HGINDO</h1>
          <p className="sub" style={{ marginTop: "12px", fontSize: "15px" }}>
            Kelola booking kargo, unggah dokumen AWB/BL, kirim Pre-Alert email
            otomatis ke customer, pantau prediksi keterlambatan berbasis AI, dan
            cegah biaya demurrage dalam satu platform terpadu.
          </p>

          <div className="row" style={{ marginTop: "24px" }}>
            <Link href={session ? "/beranda" : "/login"} className="btn p">
              {session ? "Masuk ke Sistem Internal" : "Login Agen HGINDO"}
            </Link>
            <Link href="/track" className="btn">
              Portal Tracking Customer (Tanpa Login)
            </Link>
          </div>
        </section>

        <section
          className="page-enter delay-1 track-card"
          style={{
            border: "1px solid var(--bd)",
            borderRadius: "8px",
            padding: "20px",
            background: "var(--s)",
          }}
        >
          <h2 style={{ marginTop: 0 }}>Lacak Status Shipment Anda</h2>
          <p className="sub" style={{ marginBottom: "14px" }}>
            Customer dapat membuka tautan unik dari email Pre-Alert atau
            memasukkan nomor AWB / BL / Booking di bawah ini tanpa perlu login.
          </p>
          <form action="/track" method="get" className="row">
            <input
              name="q"
              type="text"
              placeholder="Contoh: HLCUJKT261104412, 618-33017204, atau SHP-2026-0001"
              style={{ flex: 1, minWidth: "240px" }}
            />
            <button type="submit" className="btn p">
              Lacak Kargo
            </button>
          </form>
        </section>

        <section className="feature-grid page-enter delay-2">
          <div className="feature-item">
            <h3>Booking &amp; Dokumen Terpusat</h3>
            <p>
              Pencatatan booking AIR dan SEA, nomor AWB/BL, penugasan agen luar
              negeri, serta penyimpanan dokumen PDF/JPG yang rapi.
            </p>
          </div>
          <div className="feature-item">
            <h3>Update Status &amp; Pre-Alert Otomatis</h3>
            <p>
              Pembaruan tahapan Received, Departure, Transit, hingga Landing
              berurutan lengkap dengan template email Pre-Alert dan log kirim.
            </p>
          </div>
          <div className="feature-item">
            <h3>Prediksi AI &amp; Laporan Demurrage</h3>
            <p>
              Prediksi ETA, skor risiko keterlambatan, pemantauan sisa free time
              storage (&le; 2 hari), serta ekspor laporan pengiriman dan risiko.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
