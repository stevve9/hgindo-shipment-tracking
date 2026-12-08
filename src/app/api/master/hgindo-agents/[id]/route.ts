import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { isValidEmail } from "@/lib/constants";
import { deleteHGIndoAgent, updateHGIndoAgent } from "@/lib/repository";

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

    const result = await updateHGIndoAgent(id, {
      namaHGIndo,
      emailHGIndo,
      nomorTelepon,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ data: result.data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui agen HGINDO." },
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
  const result = await deleteHGIndoAgent(id, session.agent.idAgentHGIndo);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
