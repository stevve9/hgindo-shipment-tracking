import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { isValidEmail } from "@/lib/constants";
import { deleteOverseasAgent, updateOverseasAgent } from "@/lib/repository";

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

    const updated = await updateOverseasAgent(id, {
      nameAgent,
      namaPerusahaan,
      negara,
      email,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "Data agen luar negeri tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: updated });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memperbarui agen luar negeri.",
      },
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
  const result = await deleteOverseasAgent(id);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
