import {
  ArrowRight,
  MailCheck,
  PackageCheck,
  Search,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getCurrentAgent } from "@/lib/auth";

export default async function LandingPage() {
  const session = await getCurrentAgent();

  return (
    <div className="landing-shell">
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
              Portal Tracking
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
        {/* Hero 2 Kolom Seimbang */}
        <section className="landing-hero-grid">
          <div className="page-enter">
            <div className="hero-badge">
              <span className="hero-badge-dot" aria-hidden="true" />
              Freight Forwarding · AIR &amp; SEA · EXPORT &amp; IMPORT
            </div>

            <h1>
              Sistem Pelacakan Shipment &amp; Pemantauan Demurrage PT HGINDO
            </h1>

            <p className="sub" style={{ marginTop: "14px", fontSize: "15px" }}>
              Kelola booking kargo, dokumen AWB/BL, notifikasi email Pre-Alert
              otomatis, hingga prediksi keterlambatan berbasis AI dalam satu
              platform terpadu.
            </p>

            <div className="row" style={{ marginTop: "24px" }}>
              <Link href={session ? "/beranda" : "/login"} className="btn p">
                {session ? "Masuk ke Sistem Internal" : "Login Agen HGINDO"}
                <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <a href="#alur-sistem" className="btn">
                Lihat Alur Kerja
              </a>
            </div>

            <div className="hero-stats">
              <div>
                <b>AIR &amp; SEA</b>
                <span>Export &amp; Import</span>
              </div>
              <div>
                <b>4 Tahap Status</b>
                <span>Received s.d. Landing</span>
              </div>
              <div>
                <b>AI Demurrage</b>
                <span>Peringatan &le; 2 hari</span>
              </div>
            </div>
          </div>

          {/* Kartu Lacak Kargo & Pratinjau Mini Linimasa */}
          <div className="hero-panel page-enter delay-1">
            <div className="hero-panel-section">
              <h2 style={{ margin: "0 0 6px", fontSize: "15px" }}>
                Lacak Status Shipment Anda
              </h2>
              <p className="mu" style={{ margin: "0 0 14px", fontSize: "13px" }}>
                Masukkan nomor AWB, BL, atau ID Booking tanpa perlu login, atau
                buka tautan dari email Pre-Alert.
              </p>

              <form action="/track" method="get" className="row">
                <input
                  name="q"
                  type="text"
                  placeholder="Nomor AWB, BL, atau ID Booking"
                  style={{ flex: 1, minWidth: "180px" }}
                />
                <button type="submit" className="btn p">
                  <Search size={14} strokeWidth={1.75} aria-hidden="true" />
                  Lacak
                </button>
              </form>

              <div
                className="row"
                style={{ marginTop: "12px", gap: "6px", fontSize: "12px" }}
              >
                <span className="mu">Coba cepat:</span>
                <Link href="/track?q=HLCUJKT261104412" className="chip">
                  HLCUJKT261104412
                </Link>
                <Link href="/track?q=618-33017204" className="chip">
                  618-33017204
                </Link>
              </div>
            </div>

            <div className="hero-panel-preview">
              <div
                className="row"
                style={{ justifyContent: "space-between", fontSize: "12px" }}
              >
                <span className="mono">SHP-2026-0001 · SEA</span>
                <span className="tag wr">Transit</span>
              </div>

              <div className="route-bar">
                <b className="mono">IDJKT</b>
                <span className="route-line done" />
                <span className="mono mu">SGSIN</span>
                <span className="route-line" />
                <b className="mono">NLRTM</b>
              </div>

              <div
                className="row"
                style={{
                  justifyContent: "space-between",
                  fontSize: "12px",
                  color: "var(--t2)",
                }}
              >
                <span>ETA Prediksi: 16 Des 2026</span>
                <span>Free time: 7 hari</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Fitur Utama Berikon */}
        <section className="feature-grid page-enter delay-2">
          <div className="feature-item">
            <div className="feature-icon" aria-hidden="true">
              <PackageCheck size={18} strokeWidth={1.75} />
            </div>
            <h3>Booking &amp; Dokumen Terpusat</h3>
            <p>
              Pencatatan booking AIR dan SEA, nomor AWB/BL, penugasan agen luar
              negeri, serta penyimpanan dokumen PDF/JPG yang terverifikasi.
            </p>
          </div>

          <div className="feature-item">
            <div className="feature-icon" aria-hidden="true">
              <MailCheck size={18} strokeWidth={1.75} />
            </div>
            <h3>Update Status &amp; Pre-Alert Otomatis</h3>
            <p>
              Pembaruan tahapan Received, Departure, Transit, hingga Landing
              berurutan lengkap dengan template email Pre-Alert dan log kirim.
            </p>
          </div>

          <div className="feature-item">
            <div className="feature-icon" aria-hidden="true">
              <ShieldAlert size={18} strokeWidth={1.75} />
            </div>
            <h3>Prediksi AI &amp; Laporan Demurrage</h3>
            <p>
              Prediksi ETA, skor risiko keterlambatan, pemantauan sisa free time
              storage (&le; 2 hari), serta ekspor laporan PDF dan Excel.
            </p>
          </div>
        </section>

        {/* 4 Tahap Alur Kerja Sistem */}
        <section id="alur-sistem" className="flow-section page-enter delay-2">
          <h2 style={{ margin: "0 0 4px", fontSize: "16px" }}>
            Alur Operasional Pengiriman
          </h2>
          <p className="sub" style={{ margin: 0, fontSize: "13px" }}>
            Terintegrasi dari pencatatan booking internal hingga transparansi
            status ke customer.
          </p>

          <div className="flow-grid">
            <div className="flow-step">
              <span className="flow-num">01</span>
              <h3>Booking &amp; Dokumen</h3>
              <p>
                Agen HGINDO membuat booking, mengunggah AWB/BL, dan menugaskan
                mitra agen luar negeri.
              </p>
            </div>
            <div className="flow-step">
              <span className="flow-num">02</span>
              <h3>Update Status Berurutan</h3>
              <p>
                Perbarui posisi kargo mulai Received, Departure, Transit, sampai
                Landing secara tervalidasi.
              </p>
            </div>
            <div className="flow-step">
              <span className="flow-num">03</span>
              <h3>Pre-Alert &amp; Portal Publik</h3>
              <p>
                Kirim email Pre-Alert bertautan aman agar customer bisa memantau
                linimasa tanpa login.
              </p>
            </div>
            <div className="flow-step">
              <span className="flow-num">04</span>
              <h3>Prediksi AI &amp; Laporan</h3>
              <p>
                Pantau skor risiko keterlambatan, alert free time kritis, dan
                ekspor laporan PDF/Excel.
              </p>
            </div>
          </div>
        </section>
      </div>

      <footer className="landing-footer">
        <div
          className="landing-inner row"
          style={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <span>
            <b style={{ color: "var(--tx)" }}>PT HGINDO</b> · PT Hubungan Global
            Indonesia · Shipment Tracking System
          </span>
          <div className="row" style={{ gap: "16px" }}>
            <Link href="/track">Portal Tracking</Link>
            <Link href={session ? "/beranda" : "/login"}>
              {session ? "Beranda Agen" : "Login Agen"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
