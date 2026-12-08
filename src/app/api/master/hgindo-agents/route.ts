import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { isValidEmail } from "@/lib/constants";
import { createHGIndoAgent, listHGIndoAgents } from "@/lib/repository";

export async function GET() {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const data = await listHGIndoAgents();
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat agen HGINDO." },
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
      namaHGIndo?: string;
      emailHGIndo?: string;
      nomorTelepon?: string;
    };

    const namaHGIndo = (body.namaHGIndo ?? "").trim();
    const emailHGIndo = (body.emailHGIndo ?? "").trim();
    const nomorTelepon = (body.nomorTelepon ?? "").trim();

    if (!namaHGIndo || !emailHGIndo) {
      return NextResponse.json(
        { error: "Data wajib (nama dan email) tidak lengkap." },
        { status: 400 }
      );
    }
    if (!isValidEmail(emailHGIndo)) {
      return NextResponse.json(
        { error: "Format email agen HGINDO tidak valid." },
        { status: 400 }
      );
    }
    if (!nomorTelepon) {
      return NextResponse.json(
        { error: "Nomor telepon wajib diisi sesuai struktur data." },
        { status: 400 }
      );
    }

    const result = await createHGIndoAgent({
      namaHGIndo,
      emailHGIndo,
      nomorTelepon,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ data: result.data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan agen HGINDO." },
      { status: 500 }
    );
  }
}
