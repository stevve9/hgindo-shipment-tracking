import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { isValidEmail } from "@/lib/constants";
import { deleteCustomer, updateCustomer } from "@/lib/repository";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { id } = await context.params;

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

    const updated = await updateCustomer(id, { nama, email, nomorTelepon, alamat });
    if (!updated) {
      return NextResponse.json(
        { error: "Data customer tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui customer." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { id } = await context.params;
  const result = await deleteCustomer(id);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
