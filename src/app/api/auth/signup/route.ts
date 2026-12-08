import { NextResponse } from "next/server";
import { signUpAgent } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      namaHGIndo?: string;
      email?: string;
      nomorTelepon?: string;
      password?: string;
    };

    const result = await signUpAgent({
      namaHGIndo: body.namaHGIndo ?? "",
      email: body.email ?? "",
      nomorTelepon: body.nomorTelepon ?? "",
      password: body.password ?? "",
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mendaftarkan akun." },
      { status: 500 }
    );
  }
}
