import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import {
  getEmailTemplateByStage,
  getShipmentDetail,
  recordEmailLogAndMaybeUpdateStatus,
} from "@/lib/booking-repository";
import { isValidEmail } from "@/lib/constants";
import { dispatchEmail, renderEmailFromTemplate } from "@/lib/email-service";

/**
 * UC-07: Send Booking Confirmation
 * - Prasyarat: shipment berstatus Booking Dibuat (atau kirim ulang konfirmasi bila diminta).
 * - Kondisi gagal: data tidak lengkap, email customer tidak valid, atau pengiriman gagal (log Gagal Kirim).
 * - Sukses: status berubah menjadi Booking Terkonfirmasi dan log Terkirim tercatat di EmailLog.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const detail = await getShipmentDetail(id);
    if (!detail) {
      return NextResponse.json(
        { error: "Data shipment tidak ditemukan." },
        { status: 404 }
      );
    }

    const { shipment, customer, documents, latestPrediction, statusLogs } =
      detail;

    if (!customer || !customer.email || !isValidEmail(customer.email)) {
      return NextResponse.json(
        {
          error:
            "Data customer tidak lengkap atau alamat email customer tidak valid.",
        },
        { status: 400 }
      );
    }

    if (
      !shipment.portOfLoading ||
      !shipment.portOfDischarge ||
      !shipment.carrierName
    ) {
      return NextResponse.json(
        { error: "Data booking belum lengkap untuk dikonfirmasi." },
        { status: 400 }
      );
    }

    const template = await getEmailTemplateByStage("Booking");
    if (!template) {
      return NextResponse.json(
        { error: "Template email tahap Booking belum tersedia." },
        { status: 400 }
      );
    }

    const rendered = renderEmailFromTemplate({
      template,
      shipment,
      customer,
      latestPrediction,
      latestLog: statusLogs[0] ?? null,
      documents,
      includeTrackingLink: true,
    });

    const sendResult = await dispatchEmail({
      to: customer.email,
      subject: rendered.subject,
      body: rendered.body,
    });

    const shouldAdvanceStatus =
      sendResult.delivered && shipment.statusTerakhir === "Booking Dibuat";

    const recorded = await recordEmailLogAndMaybeUpdateStatus({
      idShipment: shipment.idShipment,
      idTemplate: template.idTemplate,
      recipientEmail: customer.email,
      deliveryStatus: sendResult.delivered ? "Terkirim" : "Gagal Kirim",
      errorMessage: sendResult.errorMessage,
      newShipmentStatus: shouldAdvanceStatus
        ? "Booking Terkonfirmasi"
        : undefined,
    });

    if (!sendResult.delivered) {
      return NextResponse.json(
        {
          error: `Pengiriman email konfirmasi gagal: ${sendResult.errorMessage}. Log Gagal Kirim telah dicatat.`,
          data: recorded,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      provider: sendResult.provider,
      data: recorded,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengirim email konfirmasi booking.",
      },
      { status: 500 }
    );
  }
}
