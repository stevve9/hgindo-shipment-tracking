import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { resendFailedEmailLogs } from "@/lib/status-email-repository";

/**
 * UC-10: Resend untuk email dengan status Gagal Kirim.
 */
export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { ids?: string[] };
    const ids = Array.isArray(body.ids) ? body.ids : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu log email Gagal Kirim untuk dikirim ulang." },
        { status: 400 }
      );
    }

    const result = await resendFailedEmailLogs(ids);
    if (result.updated.length === 0) {
      return NextResponse.json(
        { error: "Data log email tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: result });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal mengirim ulang email.",
      },
      { status: 500 }
    );
  }
}
