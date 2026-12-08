import { NextResponse } from "next/server";
import { recalculateAIPredictions } from "@/lib/ai-repository";
import { getCurrentAgent } from "@/lib/auth";

/**
 * UC-06: Hitung ulang prediksi ETA & skor risiko keterlambatan AI.
 * Mendukung flag opsional `simulateFailure: true` untuk demo cabang fallback
 * (Kondisi gagal UC-06: Layanan AI bermasalah, tampilkan estimasi jadwal standar).
 */
export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      idShipment?: string;
      simulateFailure?: boolean;
    };

    if (body.simulateFailure) {
      return NextResponse.json(
        {
          error:
            "Layanan prediksi AI sedang tidak tersedia. Sistem menampilkan estimasi jadwal standar.",
          fallback: true,
        },
        { status: 503 }
      );
    }

    const updated = await recalculateAIPredictions(
      body.idShipment?.trim() || undefined
    );
    return NextResponse.json({ data: updated });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Layanan prediksi AI bermasalah. Menampilkan estimasi jadwal standar.",
        fallback: true,
      },
      { status: 503 }
    );
  }
}
