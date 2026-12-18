import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import {
  createShipmentBooking,
  getEmailTemplateByStage,
  getShipmentDetail,
  listShipmentsWithRelations,
  recordEmailLogAndMaybeUpdateStatus,
} from "@/lib/booking-repository";
import { MODA_OPTIONS } from "@/lib/constants";
import { dispatchEmail, renderEmailFromTemplate } from "@/lib/email-service";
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
      sendConfirmationEmail?: boolean;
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

    const shouldSendEmail = body.sendConfirmationEmail !== false;

    // UC-07 opsional (sesuai pilihan agen di form): kirim email Konfirmasi Booking (TPL-001) & ubah status ke Booking Terkonfirmasi
    let finalShipment = created.shipment;
    let emailDelivered = false;
    let emailError: string | null = null;
    if (shouldSendEmail) {
      try {
        const [detail, template] = await Promise.all([
          getShipmentDetail(created.shipment.idShipment),
          getEmailTemplateByStage("Booking"),
        ]);
        if (detail?.customer && template) {
          const rendered = renderEmailFromTemplate({
            template,
            shipment: detail.shipment,
            customer: detail.customer,
            latestPrediction: detail.latestPrediction,
            latestLog: null,
            documents: detail.documents,
            includeTrackingLink: true,
          });
          const sendResult = await dispatchEmail({
            to: detail.customer.email,
            subject: rendered.subject,
            body: rendered.body,
          });
          emailDelivered = sendResult.delivered;
          emailError = sendResult.errorMessage;
          const recorded = await recordEmailLogAndMaybeUpdateStatus({
            idShipment: detail.shipment.idShipment,
            idTemplate: template.idTemplate,
            recipientEmail: detail.customer.email,
            deliveryStatus: sendResult.delivered ? "Terkirim" : "Gagal Kirim",
            errorMessage: sendResult.errorMessage,
            newShipmentStatus: sendResult.delivered
              ? "Booking Terkonfirmasi"
              : undefined,
          });
          if (recorded.shipment) {
            finalShipment = recorded.shipment;
          }
        }
      } catch (confirmErr) {
        emailError =
          confirmErr instanceof Error
            ? confirmErr.message
            : "Gagal mengirim email konfirmasi otomatis.";
      }
    }

    return NextResponse.json(
      {
        data: {
          shipment: finalShipment,
          prediction: created.prediction,
          emailDelivered,
          emailError,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat booking." },
      { status: 500 }
    );
  }
}
