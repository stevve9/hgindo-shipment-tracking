import { NextResponse } from "next/server";
import {
  recalculateAIPredictions,
  updateLatestAIPrediction,
} from "@/lib/ai-repository";
import { getCurrentAgent } from "@/lib/auth";

/**
 * UC-06: Analisis AI ETA & Delay Risk (Create & Update).
 * - POST (mode: "create", default): hitung dan simpan record prediksi baru (PRD-XXXX).
 * - PUT / POST (mode: "update"): hitung ulang dan perbarui record prediksi terakhir.
 * Mendukung flag opsional `simulateFailure: true` untuk demo cabang fallback.
 */
async function handleRequest(request: Request, defaultMode: "create" | "update") {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      idShipment?: string;
      mode?: "create" | "update";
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

    const mode = body.mode ?? defaultMode;
    const idShipment = body.idShipment?.trim() || undefined;

    if (mode === "update") {
      if (!idShipment) {
        return NextResponse.json(
          { error: "Pilih shipment yang prediksinya ingin diperbarui." },
          { status: 400 }
        );
      }
      const result = await updateLatestAIPrediction(idShipment);
      return NextResponse.json({
        data: [result.prediction],
        operation: result.operation,
      });
    }

    const created = await recalculateAIPredictions(idShipment);
    return NextResponse.json({
      data: created,
      operation: "created",
    });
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

export async function POST(request: Request) {
  return handleRequest(request, "create");
}

export async function PUT(request: Request) {
  return handleRequest(request, "update");
}
