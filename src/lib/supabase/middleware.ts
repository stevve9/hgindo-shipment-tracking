import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "./config";

export const DEMO_SESSION_COOKIE = "hgindo_demo_session";

// Rute publik yang boleh diakses tanpa login (Landing, Login, Portal Tracking, API Auth & Public Track)
const PUBLIC_PREFIXES = ["/login", "/track", "/api/auth", "/api/track"];

function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Memperbarui sesi Supabase (atau memeriksa cookie sesi Mode Demo) dan
 * mengarahkan pengguna yang belum login ke halaman /login.
 */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });

  const isPublic = isPublicPath(pathname);

  // Mode Demo Lokal (ketika kredensial Supabase belum diisi di .env.local)
  if (!isSupabaseConfigured()) {
    const hasDemoSession = Boolean(
      request.cookies.get(DEMO_SESSION_COOKIE)?.value
    );

    if (!hasDemoSession && !isPublic) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (hasDemoSession && pathname === "/login") {
      const berandaUrl = request.nextUrl.clone();
      berandaUrl.pathname = "/beranda";
      return NextResponse.redirect(berandaUrl);
    }

    return response;
  }

  // Mode Supabase Auth sungguhan
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[]
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && pathname === "/login") {
    const berandaUrl = request.nextUrl.clone();
    berandaUrl.pathname = "/beranda";
    return NextResponse.redirect(berandaUrl);
  }

  return response;
}
