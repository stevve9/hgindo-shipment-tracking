import crypto from "crypto";
import { cookies } from "next/headers";
import { isValidEmail } from "@/lib/constants";
import {
  hashPassword,
  readDemoDb,
  readDemoUsers,
  verifyPassword,
  writeDemoDb,
  writeDemoUsers,
} from "@/lib/demo-store";
import { nextSequentialId } from "@/lib/id-generator";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DEMO_SESSION_COOKIE } from "@/lib/supabase/middleware";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import type { HGIndoAgent } from "@/types/database";

/**
 * Layanan autentikasi terpadu untuk Agen HGINDO.
 * - Menggunakan Supabase Auth jika .env.local sudah terisi.
 * - Otomatis memakai Mode Demo Lokal jika Supabase belum dikonfigurasi.
 * - Menautkan akun login ke tabel HGIndoAgent melalui emailHGIndo tanpa
 *   menambah kolom baru pada ERD (sesuai keputusan Bagian 9.2).
 */

export interface AuthSession {
  email: string;
  agent: HGIndoAgent;
  mode: "supabase" | "demo";
}

function getSessionSecret(): string {
  return (
    process.env.TRACKING_TOKEN_SECRET ||
    "hgindo-dev-session-secret-ganti-di-produksi-2026"
  );
}

function signDemoEmail(email: string): string {
  const payload = Buffer.from(email.toLowerCase(), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyDemoSessionCookie(rawCookie: string | undefined): string | null {
  if (!rawCookie || !rawCookie.includes(".")) return null;
  const [payload, sig] = rawCookie.split(".");
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    return Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Mencocokkan email akun login ke tabel HGIndoAgent.
 * Jika belum ada (misal pengguna baru Sign Up), otomatis membuat baris HGIndoAgent baru.
 */
async function ensureHGIndoAgentRecord(params: {
  email: string;
  nama?: string;
  nomorTelepon?: string;
}): Promise<HGIndoAgent> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const fallbackName =
    params.nama?.trim() ||
    normalizedEmail
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  const fallbackPhone = params.nomorTelepon?.trim() || "-";

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const existing = db.HGIndoAgent.find(
      (a) => a.emailHGIndo.toLowerCase() === normalizedEmail
    );
    if (existing) return existing;

    const newAgent: HGIndoAgent = {
      idAgentHGIndo: nextSequentialId(
        db.HGIndoAgent.map((a) => a.idAgentHGIndo),
        "HGA-",
        3
      ),
      namaHGIndo: fallbackName,
      emailHGIndo: normalizedEmail,
      nomorTelepon: fallbackPhone,
    };

    db.HGIndoAgent.push(newAgent);
    writeDemoDb(db);
    return newAgent;
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("HGIndoAgent")
    .select("idAgentHGIndo, namaHGIndo, emailHGIndo, nomorTelepon")
    .ilike("emailHGIndo", normalizedEmail)
    .maybeSingle();

  if (existing) {
    return existing as HGIndoAgent;
  }

  const { data: allIds } = await supabase
    .from("HGIndoAgent")
    .select("idAgentHGIndo");

  const idAgentHGIndo = nextSequentialId(
    (allIds ?? []).map((r: { idAgentHGIndo: string }) => r.idAgentHGIndo),
    "HGA-",
    3
  );

  const newAgent: HGIndoAgent = {
    idAgentHGIndo,
    namaHGIndo: fallbackName,
    emailHGIndo: normalizedEmail,
    nomorTelepon: fallbackPhone,
  };

  const { data: inserted, error } = await supabase
    .from("HGIndoAgent")
    .insert(newAgent)
    .select("idAgentHGIndo, namaHGIndo, emailHGIndo, nomorTelepon")
    .single();

  if (error || !inserted) {
    // Kembalikan objek sementara bila insert gagal karena race condition
    return newAgent;
  }

  return inserted as HGIndoAgent;
}

export async function getCurrentAgent(): Promise<AuthSession | null> {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    const email = verifyDemoSessionCookie(
      cookieStore.get(DEMO_SESSION_COOKIE)?.value
    );
    if (!email) return null;

    const agent = await ensureHGIndoAgentRecord({ email });
    return { email, agent, mode: "demo" };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) return null;

  const agent = await ensureHGIndoAgentRecord({
    email: user.email,
    nama: (user.user_metadata?.namaHGIndo as string | undefined) ?? undefined,
    nomorTelepon:
      (user.user_metadata?.nomorTelepon as string | undefined) ?? undefined,
  });

  return { email: user.email, agent, mode: "supabase" };
}

export async function signInAgent(
  emailInput: string,
  password: string
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const email = emailInput.trim().toLowerCase();

  if (!email || !password) {
    return { ok: false, error: "Email dan kata sandi wajib diisi." };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }

  if (!isSupabaseConfigured()) {
    const users = readDemoUsers();
    const found = users.find((u) => u.email.toLowerCase() === email);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      return { ok: false, error: "Email atau kata sandi salah." };
    }

    const agent = await ensureHGIndoAgentRecord({ email });
    const cookieStore = await cookies();
    cookieStore.set(DEMO_SESSION_COOKIE, signDemoEmail(email), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return { ok: true, session: { email, agent, mode: "demo" } };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user?.email) {
    return {
      ok: false,
      error: "Email atau kata sandi salah, atau akun belum terverifikasi.",
    };
  }

  const agent = await ensureHGIndoAgentRecord({
    email: data.user.email,
    nama: data.user.user_metadata?.namaHGIndo as string | undefined,
    nomorTelepon: data.user.user_metadata?.nomorTelepon as string | undefined,
  });

  return {
    ok: true,
    session: { email: data.user.email, agent, mode: "supabase" },
  };
}

export async function signUpAgent(input: {
  namaHGIndo: string;
  email: string;
  nomorTelepon: string;
  password: string;
}): Promise<
  | { ok: true; message: string; requiresEmailConfirmation?: boolean }
  | { ok: false; error: string }
> {
  const namaHGIndo = input.namaHGIndo.trim();
  const email = input.email.trim().toLowerCase();
  const nomorTelepon = input.nomorTelepon.trim();
  const password = input.password;

  if (!namaHGIndo || !email || !nomorTelepon || !password) {
    return { ok: false, error: "Semua kolom pendaftaran wajib diisi." };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }
  if (password.length < 6) {
    return { ok: false, error: "Kata sandi minimal 6 karakter." };
  }

  if (!isSupabaseConfigured()) {
    const users = readDemoUsers();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return {
        ok: false,
        error: "Email sudah terdaftar. Silakan masuk menggunakan akun tersebut.",
      };
    }

    users.push({
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });
    writeDemoUsers(users);

    await ensureHGIndoAgentRecord({ email, nama: namaHGIndo, nomorTelepon });

    const cookieStore = await cookies();
    cookieStore.set(DEMO_SESSION_COOKIE, signDemoEmail(email), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return {
      ok: true,
      message: "Pendaftaran berhasil. Anda langsung masuk ke sistem.",
    };
  }

  const supabase = await createSupabaseServerClient();

  // Jika SUPABASE_SERVICE_ROLE_KEY tersedia, buat user langsung lewat Admin API
  // dengan email_confirm: true sehingga 100% bebas dari batas 2 email/jam SMTP gratis
  // Supabase serta mendukung domain internal seperti @hgindo.co.id.
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    const admin = createSupabaseAdminClient();
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          namaHGIndo,
          nomorTelepon,
        },
      });

    if (createError) {
      const msg = createError.message.toLowerCase();
      if (
        msg.includes("already been registered") ||
        msg.includes("already registered") ||
        msg.includes("already exists")
      ) {
        return {
          ok: false,
          error: "Email sudah terdaftar. Silakan masuk menggunakan akun tersebut.",
        };
      }
      return { ok: false, error: createError.message };
    }

    // Langsung masuk agar sesi cookie aktif di browser
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      return {
        ok: true,
        message: "Pendaftaran berhasil. Silakan masuk menggunakan email dan kata sandi Anda.",
      };
    }

    if (created.user?.email) {
      await ensureHGIndoAgentRecord({
        email: created.user.email,
        nama: namaHGIndo,
        nomorTelepon,
      });
    }

    return {
      ok: true,
      message: "Pendaftaran berhasil. Anda langsung masuk ke sistem.",
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        namaHGIndo,
        nomorTelepon,
      },
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  // Jika Supabase langsung memberi session (konfirmasi email dimatikan), sinkronkan HGIndoAgent sekarang
  if (data.session && data.user?.email) {
    await ensureHGIndoAgentRecord({
      email: data.user.email,
      nama: namaHGIndo,
      nomorTelepon,
    });
    return {
      ok: true,
      message: "Pendaftaran berhasil. Anda langsung masuk ke sistem.",
    };
  }

  return {
    ok: true,
    requiresEmailConfirmation: true,
    message:
      "Pendaftaran berhasil. Silakan periksa email Anda untuk konfirmasi akun sebelum masuk.",
  };
}

export async function signOutAgent(): Promise<void> {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    cookieStore.delete(DEMO_SESSION_COOKIE);
    return;
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
