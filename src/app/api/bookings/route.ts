import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import {
  createShipmentBooking,
  listShipmentsWithRelations,
} from "@/lib/booking-repository";
import { MODA_OPTIONS } from "@/lib/constants";
import type { Moda } from "@/types/database";

export async function GET() {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const data = await listShipmentsWithRelations();
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat daftar booking." },
      { status: 500 }
    );
  }
}

/**
 * UC-03: Create Shipment Booking
 * Kondisi gagal: Data rute atau moda tidak lengkap.
 */
export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      idCustomer?: string;
      idAgent?: string;
      nomorAWB?: string;
      nomorBL?: string;
      moda?: string;
      portOfLoading?: string;
      portOfDischarge?: string;
      transitLocation?: string;
      carrierName?: string;
      freeTimeDays?: number | string;
    };

    const idCustomer = (body.idCustomer ?? "").trim();
    const idAgent = (body.idAgent ?? "").trim();
    const moda = (body.moda ?? "").trim().toUpperCase();
    const portOfLoading = (body.portOfLoading ?? "").trim();
    const portOfDischarge = (body.portOfDischarge ?? "").trim();
    const carrierName = (body.carrierName ?? "").trim();
    const transitLocation = (body.transitLocation ?? "").trim() || null;
    const nomorAWB = (body.nomorAWB ?? "").trim() || null;
    const nomorBL = (body.nomorBL ?? "").trim() || null;
    const freeTimeDays = Number(body.freeTimeDays);

    if (!idCustomer) {
      return NextResponse.json(
        { error: "Customer wajib dipilih." },
        { status: 400 }
      );
    }

    if (!idAgent) {
      return NextResponse.json(
        { error: "Agen luar negeri wajib dipilih saat membuat booking." },
        { status: 400 }
      );
    }

    if (
      !MODA_OPTIONS.includes(moda as Moda) ||
      !portOfLoading ||
      !portOfDischarge ||
      !carrierName
    ) {
      return NextResponse.json(
        {
          error:
            "Data rute atau moda tidak lengkap. Pastikan moda (AIR/SEA), carrier, port of loading, dan port of discharge terisi.",
        },
        { status: 400 }
      );
    }

    if (!Number.isInteger(freeTimeDays) || freeTimeDays < 0) {
      return NextResponse.json(
        { error: "Free time (hari) harus berupa angka bulat 0 atau lebih." },
        { status: 400 }
      );
    }

    const created = await createShipmentBooking({
      idCustomer,
      idAgentHGIndo: session.agent.idAgentHGIndo,
      idAgent,
      nomorAWB,
      nomorBL,
      moda: moda as Moda,
      portOfLoading,
      portOfDischarge,
      transitLocation,
      carrierName,
      freeTimeDays,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat booking." },
      { status: 500 }
    );
  }
}
