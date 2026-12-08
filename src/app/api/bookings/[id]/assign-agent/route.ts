import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { assignOverseasAgentToShipment } from "@/lib/booking-repository";

/**
 * UC-05: Assign Overseas Agent to Shipment
 * Kondisi gagal: Agen mitra belum dipilih.
 * Catatan Bagian 9.4: Sistem hanya menyimpan penugasan idAgent (agen luar negeri tidak login).
 */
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
    const body = (await request.json()) as { idAgent?: string };
    const idAgent = (body.idAgent ?? "").trim();

    if (!idAgent) {
      return NextResponse.json(
        { error: "Agen mitra belum dipilih." },
        { status: 400 }
      );
    }

    const result = await assignOverseasAgentToShipment(id, idAgent);
    return NextResponse.json({ data: result });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menugaskan agen luar negeri.",
      },
      { status: 400 }
    );
  }
}
