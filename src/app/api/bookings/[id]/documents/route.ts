import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";
import { saveShippingDocument } from "@/lib/booking-repository";
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  DOCUMENT_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
} from "@/lib/constants";

/**
 * UC-04: Upload Shipping Documents
 * Kondisi gagal: Format (hanya PDF atau JPG) atau ukuran berkas (> 10 MB) tidak sesuai.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const jenisDokumen = String(formData.get("jenisDokumen") ?? "").trim();
    const nomorAWB = String(formData.get("nomorAWB") ?? "").trim() || null;
    const nomorBL = String(formData.get("nomorBL") ?? "").trim() || null;

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Berkas dokumen belum dipilih." },
        { status: 400 }
      );
    }

    if (!DOCUMENT_TYPES.includes(jenisDokumen as (typeof DOCUMENT_TYPES)[number])) {
      return NextResponse.json(
        { error: "Jenis dokumen tidak valid." },
        { status: 400 }
      );
    }

    // Validasi ekstensi dan MIME type: hanya PDF atau JPG
    const lowerName = file.name.toLowerCase();
    const validExt =
      lowerName.endsWith(".pdf") ||
      lowerName.endsWith(".jpg") ||
      lowerName.endsWith(".jpeg");
    const validMime = ALLOWED_DOCUMENT_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]
    );

    if (!validExt || (file.type && !validMime)) {
      return NextResponse.json(
        {
          error:
            "Format berkas tidak sesuai. Hanya file PDF atau JPG yang diperbolehkan.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_DOCUMENT_SIZE_BYTES) {
      return NextResponse.json(
        {
          error:
            "Ukuran berkas tidak sesuai. Maksimal ukuran file adalah 10 MB.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const mimeType = lowerName.endsWith(".pdf")
      ? "application/pdf"
      : "image/jpeg";

    const saved = await saveShippingDocument({
      idShipment: id,
      jenisDokumen,
      fileName: file.name,
      mimeType,
      buffer,
      nomorAWB,
      nomorBL,
    });

    return NextResponse.json({ data: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengunggah dokumen." },
      { status: 500 }
    );
  }
}
