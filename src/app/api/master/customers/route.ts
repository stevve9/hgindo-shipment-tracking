import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { isValidEmail } from "@/lib/constants";
import { createCustomer, listCustomers } from "@/lib/repository";

export async function GET() {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const data = await listCustomers();
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat data customer." },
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
      nama?: string;
      email?: string;
      nomorTelepon?: string;
      alamat?: string;
    };

    const nama = (body.nama ?? "").trim();
    const email = (body.email ?? "").trim();
    const nomorTelepon = (body.nomorTelepon ?? "").trim();
    const alamat = (body.alamat ?? "").trim();

    if (!nama || !email) {
      return NextResponse.json(
        { error: "Data wajib (nama dan email) tidak lengkap." },
        { status: 400 }
      );
    }
    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Format email customer tidak valid." },
        { status: 400 }
      );
    }
    if (!nomorTelepon || !alamat) {
      return NextResponse.json(
        { error: "Nomor telepon dan alamat wajib diisi sesuai struktur data." },
        { status: 400 }
      );
    }

    const created = await createCustomer({ nama, email, nomorTelepon, alamat });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan customer." },
      { status: 500 }
    );
  }
}
