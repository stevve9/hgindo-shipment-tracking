import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import {
  listEmailTemplates,
  saveEmailTemplate,
} from "@/lib/status-email-repository";
import type { EmailTemplateStage } from "@/types/database";

export async function GET() {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const data = await listEmailTemplates();
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal memuat template email.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      namaTemplate?: string;
      tahapanStatus?: EmailTemplateStage;
      emailSubject?: string;
      emailBody?: string;
    };

    const result = await saveEmailTemplate({
      namaTemplate: body.namaTemplate ?? "",
      tahapanStatus: (body.tahapanStatus ?? "Departure") as EmailTemplateStage,
      emailSubject: body.emailSubject ?? "",
      emailBody: body.emailBody ?? "",
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ data: result.data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan template email.",
      },
      { status: 500 }
    );
  }
}
