import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { listEmailLogsDetailed } from "@/lib/status-email-repository";

export async function GET() {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const data = await listEmailLogsDetailed();
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat log email." },
      { status: 500 }
    );
  }
}
