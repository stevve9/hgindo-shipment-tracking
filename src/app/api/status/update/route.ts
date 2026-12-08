import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { TRACKING_STAGE_SEQUENCE } from "@/lib/constants";
import { updateShipmentStatusWithAI } from "@/lib/status-email-repository";
import type { TrackingStage } from "@/types/database";

/**
 * UC-08: Update Shipment Status
 * - Validasi urutan status (Received -> Departure -> Transit -> Landing, tidak boleh melompat).
 * - Shipment berstatus Landing tidak bisa diperbarui lagi.
 * - Otomatis menghitung ulang AIPrediction dan memperbarui Shipment.statusTerakhir.
 */
export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      idShipment?: string;
      tahapanStatus?: string;
      lokasiAktual?: string;
      tanggalWaktuAktual?: string;
      catatan?: string;
      updatedBy?: string;
    };

    const idShipment = (body.idShipment ?? "").trim();
    const tahapanStatus = (body.tahapanStatus ?? "").trim();

    if (!idShipment) {
      return NextResponse.json(
        { error: "Shipment wajib dipilih." },
        { status: 400 }
      );
    }

    if (
      !TRACKING_STAGE_SEQUENCE.includes(tahapanStatus as TrackingStage)
    ) {
      return NextResponse.json(
        {
          error:
            "Tahapan status tidak valid. Pilih salah satu dari: Received, Departure, Transit, atau Landing.",
        },
        { status: 400 }
      );
    }

    const result = await updateShipmentStatusWithAI({
      idShipment,
      tahapanStatus: tahapanStatus as TrackingStage,
      lokasiAktual: body.lokasiAktual ?? "",
      tanggalWaktuAktual: body.tanggalWaktuAktual ?? "",
      catatan: body.catatan ?? null,
      updatedBy: body.updatedBy?.trim() || session.agent.namaHGIndo,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ data: result.data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui status." },
      { status: 500 }
    );
  }
}
