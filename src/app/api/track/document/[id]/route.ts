import { NextResponse } from "next/server";
import { readPublicDocumentWithToken } from "@/lib/public-tracking";

/**
 * Endpoint publik untuk mengunduh/melihat dokumen pengiriman (UC-11)
 * tanpa login, diamankan dengan token HMAC-SHA256 shipment terkait.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";

  const result = await readPublicDocumentWithToken(id, token);
  if (!result) {
    return NextResponse.json(
      { error: "Tautan dokumen tidak valid atau tidak ditemukan." },
      { status: 404 }
    );
  }

  return new NextResponse(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "Content-Disposition": `inline; filename="${result.doc.namaFile}"`,
    },
  });
}
