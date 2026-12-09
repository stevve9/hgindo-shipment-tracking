"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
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
      { href: "/track", label: "Dokumen Pengiriman" },
      { href: "/track/tautan-tidak-valid", label: "Tautan Tidak Valid" },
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
      { href: "/booking/baru", label: "Buat Booking Baru" },
      { href: "/booking", label: "Daftar Booking" },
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
      return pathname === "/booking" || (pathname.startsWith("/booking/") && pathname !== "/booking/baru");
    }
    return pathname === href;
  }

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Navigasi utama">
        <div>
          <Link href="/beranda" className="brand">
            <BrandMark
              title="HGIndo"
              subtitle="Sistem Informasi Logistik"
            />
          </Link>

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
        </div>

        <div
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
      </nav>

      <main key={pathname} className="page-enter">
        {children}
      </main>
    </div>
  );
}
