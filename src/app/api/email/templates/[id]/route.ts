import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { saveEmailTemplate } from "@/lib/status-email-repository";
import type { EmailTemplateStage } from "@/types/database";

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
    const body = (await request.json()) as {
      namaTemplate?: string;
      tahapanStatus?: EmailTemplateStage;
      emailSubject?: string;
      emailBody?: string;
    };

    const result = await saveEmailTemplate({
      idTemplate: id,
      namaTemplate: body.namaTemplate ?? "",
      tahapanStatus: (body.tahapanStatus ?? "Departure") as EmailTemplateStage,
      emailSubject: body.emailSubject ?? "",
      emailBody: body.emailBody ?? "",
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ data: result.data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memperbarui template email.",
      },
      { status: 500 }
    );
  }
}
