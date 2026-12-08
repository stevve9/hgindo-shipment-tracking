import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { sendPreAlertForShipment } from "@/lib/status-email-repository";

/**
 * Mengirim peringatan risiko demurrage (menggunakan alur email Pre-Alert tahap Landing
 * agar patuh pada 5 template baku ERD tanpa menambah tabel/kolom baru).
 */
export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { idShipments?: string[] };
    const idShipments = Array.isArray(body.idShipments)
      ? Array.from(new Set(body.idShipments.filter(Boolean)))
      : [];

    if (idShipments.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu shipment berisiko tinggi terlebih dahulu." },
        { status: 400 }
      );
    }

    let sentCount = 0;
    let failedCount = 0;

    for (const idShipment of idShipments) {
      const res = await sendPreAlertForShipment({
        idShipment,
        stage: "Landing",
      });
      if (res.ok) sentCount += 1;
      else failedCount += 1;
    }

    return NextResponse.json({
      data: {
        total: idShipments.length,
        sentCount,
        failedCount,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengirim peringatan risiko demurrage.",
      },
      { status: 500 }
    );
  }
}
