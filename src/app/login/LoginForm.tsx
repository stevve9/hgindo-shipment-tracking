"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";

interface LoginFormProps {
  mode: "supabase" | "demo";
}

export function LoginForm({ mode }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/beranda";

  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Field Sign In & Sign Up
  const [namaHGIndo, setNamaHGIndo] = useState("");
  const [email, setEmail] = useState(
    mode === "demo" ? "bagas@hgindo.co.id" : ""
  );
  const [nomorTelepon, setNomorTelepon] = useState("");
  const [password, setPassword] = useState(mode === "demo" ? "hgindo123" : "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const endpoint =
        tab === "signin" ? "/api/auth/signin" : "/api/auth/signup";
      const payload =
        tab === "signin"
          ? { email, password }
          : { namaHGIndo, email, nomorTelepon, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        requiresEmailConfirmation?: boolean;
      };

      if (!res.ok) {
        setError(data.error || "Gagal memproses autentikasi.");
        return;
      }

      if (data.requiresEmailConfirmation) {
        setSuccessMessage(
          data.message || "Silakan periksa email Anda untuk konfirmasi akun."
        );
        setTab("signin");
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server. Coba beberapa saat lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login" style={{ position: "relative" }}>
      <div className="login-theme-corner">
        <ThemeToggle compact />
      </div>
      <div className="login-card">
        <div className="brand" style={{ padding: "0 0 20px" }}>
          <BrandMark
            title="Sistem Informasi HGIndo"
            subtitle="PT Hubungan Global Indonesia"
            size="lg"
          />
        </div>

        <div className="tabs" role="tablist" aria-label="Mode autentikasi">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "signin"}
            className={tab === "signin" ? "on" : ""}
            onClick={() => {
              setTab("signin");
              setError(null);
              setSuccessMessage(null);
            }}
          >
            Masuk (Sign In)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "signup"}
            className={tab === "signup" ? "on" : ""}
            onClick={() => {
              setTab("signup");
              setError(null);
              setSuccessMessage(null);
              if (mode === "demo" && email === "bagas@hgindo.co.id") {
                setEmail("");
                setPassword("");
              }
            }}
          >
            Daftar (Sign Up)
          </button>
        </div>

        {error && <div className="alert">{error}</div>}
        {successMessage && <div className="alert s">{successMessage}</div>}

        <form onSubmit={handleSubmit}>
          {tab === "signup" && (
            <>
              <div className="f">
                <label htmlFor="namaHGIndo">Nama Lengkap Agen</label>
                <input
                  id="namaHGIndo"
                  type="text"
                  value={namaHGIndo}
                  onChange={(e) => setNamaHGIndo(e.target.value)}
                  placeholder="Contoh: Nadia Kusuma"
                  required
                />
              </div>

              <div className="f">
                <label htmlFor="nomorTelepon">Nomor Telepon</label>
                <input
                  id="nomorTelepon"
                  type="text"
                  value={nomorTelepon}
                  onChange={(e) => setNomorTelepon(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  required
                />
              </div>
            </>
          )}

          <div className="f">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@hgindo.co.id"
              required
            />
          </div>

          <div className="f">
            <label htmlFor="password">Kata sandi</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tab === "signup" ? "Minimal 6 karakter" : ""}
              minLength={6}
              required
            />
          </div>

          <button
            type="submit"
            className="btn p"
            style={{ width: "100%" }}
            disabled={loading}
          >
            {loading
              ? "Memproses..."
              : tab === "signin"
              ? "Masuk"
              : "Daftar Akun Agen"}
          </button>
        </form>

        {mode === "demo" && (
          <div className="alert info" style={{ marginTop: "16px", fontSize: "12.5px" }}>
            <b>Mode Demo Lokal aktif</b> (Supabase belum dikonfigurasi).
            <br />
            Akun uji coba: <span className="mono">bagas@hgindo.co.id</span> /{" "}
            <span className="mono">hgindo123</span>
          </div>
        )}

        <p className="hint" style={{ marginTop: "14px" }}>
          {tab === "signin"
            ? "Lupa kata sandi? Hubungi administrator."
            : "Akun baru otomatis terhubung ke data Agen HGINDO melalui email."}
        </p>

        <div style={{ marginTop: "16px" }}>
          <Link href="/" className="back-link">
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            Kembali ke halaman utama
          </Link>
        </div>
      </div>
    </div>
  );
}
