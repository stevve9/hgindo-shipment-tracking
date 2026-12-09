/**
 * Pemeriksaan konfigurasi layanan eksternal (Supabase & Resend).
 * Jika URL dan Anon Key Supabase belum diisi pada .env.local, aplikasi
 * otomatis beroperasi dalam Mode Demo Lokal agar tetap mudah dijalankan & diuji.
 */

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && anonKey && url.startsWith("http"));
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function isGmailSmtpConfigured(): boolean {
  return Boolean(
    process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim()
  );
}

export function getRuntimeMode(): "supabase" | "demo" {
  return isSupabaseConfigured() ? "supabase" : "demo";
}
