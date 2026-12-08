import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { isValidEmail } from "@/lib/constants";
import { createOverseasAgent, listOverseasAgents } from "@/lib/repository";

export async function GET() {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const data = await listOverseasAgents();
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal memuat agen luar negeri.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      nameAgent?: string;
      namaPerusahaan?: string;
      negara?: string;
      email?: string;
    };

    const nameAgent = (body.nameAgent ?? "").trim();
    const namaPerusahaan = (body.namaPerusahaan ?? "").trim();
    const negara = (body.negara ?? "").trim();
    const email = (body.email ?? "").trim();

    if (!nameAgent || !email) {
      return NextResponse.json(
        { error: "Data wajib (nama agen dan email) tidak lengkap." },
        { status: 400 }
      );
    }
    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Format email agen luar negeri tidak valid." },
        { status: 400 }
      );
    }
    if (!namaPerusahaan || !negara) {
      return NextResponse.json(
        { error: "Nama perusahaan dan negara wajib diisi sesuai struktur data." },
        { status: 400 }
      );
    }

    const created = await createOverseasAgent({
      nameAgent,
      namaPerusahaan,
      negara,
      email,
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan agen luar negeri.",
      },
      { status: 500 }
    );
  }
}
