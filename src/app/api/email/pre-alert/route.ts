import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { EMAIL_TEMPLATE_STAGES } from "@/lib/constants";
import { sendPreAlertForShipment } from "@/lib/status-email-repository";
import type { EmailTemplateStage } from "@/types/database";

/**
 * UC-09: Send Pre-Alert Email
 * Mengirim email Pre-Alert (Departure, Transit, Landing, atau tahap baku lain)
 * berdasarkan template dan data shipment, lalu mencatat log di EmailLog.
 */
export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      idShipment?: string;
      stage?: string;
      recipientEmail?: string;
      isTest?: boolean;
    };

    const idShipment = (body.idShipment ?? "").trim();
    const stage = (body.stage ?? "").trim();

    if (!idShipment) {
      return NextResponse.json(
        { error: "Shipment wajib dipilih." },
        { status: 400 }
      );
    }

    if (!EMAIL_TEMPLATE_STAGES.includes(stage as EmailTemplateStage)) {
      return NextResponse.json(
        { error: "Tahapan status Pre-Alert tidak valid." },
        { status: 400 }
      );
    }

    const result = await sendPreAlertForShipment({
      idShipment,
      stage: stage as EmailTemplateStage,
      recipientEmail: body.recipientEmail,
      isTest: Boolean(body.isTest),
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, emailLog: result.emailLog },
        { status: result.emailLog ? 502 : 400 }
      );
    }

    return NextResponse.json({ data: result.data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengirim email Pre-Alert.",
      },
      { status: 500 }
    );
  }
}
