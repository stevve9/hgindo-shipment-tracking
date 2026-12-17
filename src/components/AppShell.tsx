"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { HGIndoAgent } from "@/types/database";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";

interface AppShellProps {
  agent: HGIndoAgent;
  mode: "supabase" | "demo";
  children: React.ReactNode;
}

interface NavGroup {
  label: string;
  items: { href: string; label: string }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Linimasa Tracking",
    items: [
      { href: "/track", label: "Portal Tracking & Dokumen" },
    ],
  },
  {
    label: "Data Master",
    items: [
      { href: "/master/customer", label: "Data Customer" },
      { href: "/master/agen-hgindo", label: "Data Agen HGINDO" },
      { href: "/master/agen-luar-negeri", label: "Data Agen Luar Negeri" },
    ],
  },
  {
    label: "Booking",
    items: [
      { href: "/booking/baru", label: "Add Shipment Booking" },
      { href: "/booking", label: "Daftar Booking" },
      { href: "/booking/dokumen", label: "Upload Dokumen Shipping" },
      { href: "/booking/assign-agen", label: "Assign Agen Luar Negeri" },
    ],
  },
  {
    label: "Update Status",
    items: [
      { href: "/status/update", label: "Update Status Shipment" },
      { href: "/status/pre-alert", label: "Kirim Pre-Alert" },
    ],
  },
  {
    label: "Email",
    items: [
      { href: "/email/template", label: "Template Email" },
      { href: "/email/logs", label: "Email Delivery Logs" },
    ],
  },
  {
    label: "Analisis AI",
    items: [
      { href: "/analisis-ai/predictive", label: "AI Predictive Analysis" },
      { href: "/analisis-ai/high-risk", label: "Monitor High-Risk Alerts" },
    ],
  },
  {
    label: "Laporan",
    items: [
      { href: "/laporan/pengiriman", label: "Laporan Pengiriman" },
      { href: "/laporan/demurrage-risk", label: "Laporan Demurrage Risk" },
    ],
  },
];

export function AppShell({ agent, mode, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Tutup menu mobile otomatis setiap kali berpindah halaman
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function isActive(href: string) {
    if (href === "/booking") {
      return (
        pathname === "/booking" ||
        (pathname.startsWith("/booking/") &&
          pathname !== "/booking/baru" &&
          pathname !== "/booking/dokumen" &&
          pathname !== "/booking/assign-agen")
      );
    }
    return pathname === href;
  }

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Navigasi utama">
        {/* Bar atas ringkas khusus layar HP (< 900px) */}
        <div className="mobile-bar">
          <Link href="/beranda" className="brand" style={{ padding: 0 }}>
            <BrandMark
              title="HGIndo"
              subtitle="Sistem Informasi Logistik"
              size="sm"
            />
          </Link>
          <div className="row" style={{ gap: "6px" }}>
            <ThemeToggle compact />
            <button
              type="button"
              className="btn icon-btn sm"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X size={16} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Menu size={16} strokeWidth={1.8} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Isi menu sidebar (selalu tampil di desktop, lipat di HP) */}
        <div className={`sidebar-body${mobileMenuOpen ? " open" : ""}`}>
          <div className="sidebar-desktop-brand">
            <Link href="/beranda" className="brand">
              <BrandMark
                title="HGIndo"
                subtitle="Sistem Informasi Logistik"
              />
            </Link>
          </div>

          <Link
            href="/beranda"
            className={pathname === "/beranda" ? "on" : ""}
          >
            Beranda
          </Link>

          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <h6>{group.label}</h6>
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={isActive(item.href) ? "on" : ""}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          ))}

          <h6>Akun</h6>
          <button
            type="button"
            className="nav-btn"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? "Keluar..." : `Keluar (${agent.namaHGIndo})`}
          </button>

          <div
            className="sidebar-footer"
            style={{
              marginTop: "auto",
              paddingTop: "14px",
              marginInline: "4px",
              borderTop: "1px solid var(--bd)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            <span className="mode-badge">
              {mode === "supabase" ? "Supabase Live" : "Mode Demo Lokal"}
            </span>
            <ThemeToggle compact />
          </div>
        </div>
      </nav>

      <main key={pathname} className="page-enter">
        {children}
      </main>
    </div>
  );
}
