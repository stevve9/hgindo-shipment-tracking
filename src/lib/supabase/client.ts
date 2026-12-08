import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client untuk komponen sisi browser (Client Components).
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Konfigurasi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi."
    );
  }

  return createBrowserClient(url, anonKey);
}
