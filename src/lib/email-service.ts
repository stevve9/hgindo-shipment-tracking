import nodemailer from "nodemailer";
import { Resend } from "resend";
import { isValidEmail } from "@/lib/constants";
import { formatShortDate } from "@/lib/format";
import {
  isGmailSmtpConfigured,
  isResendConfigured,
} from "@/lib/supabase/config";
import { buildPublicTrackingUrl } from "@/lib/tracking-token";
import type {
  AIPrediction,
  Customer,
  EmailTemplate,
  Shipment,
  ShippingDocument,
  TrackingStatusLog,
} from "@/types/database";

/**
 * Layanan rendering template placeholder (Bagian 5.3) & pengiriman email (Resend / simulasi).
 */

export interface RenderedEmail {
  subject: string;
  body: string;
  trackingUrl: string;
}

export function renderEmailFromTemplate(params: {
  template: EmailTemplate;
  shipment: Shipment;
  customer: Customer;
  latestPrediction?: AIPrediction | null;
  latestLog?: TrackingStatusLog | null;
  documents?: ShippingDocument[];
  includeTrackingLink?: boolean;
}): RenderedEmail {
  const {
    template,
    shipment,
    customer,
    latestPrediction,
    latestLog,
    documents,
    includeTrackingLink = true,
  } = params;

  const rute = shipment.transitLocation
    ? `${shipment.portOfLoading} → ${shipment.portOfDischarge} (via ${shipment.transitLocation})`
    : `${shipment.portOfLoading} → ${shipment.portOfDischarge}`;

  const nomorAwbBl =
    shipment.moda === "AIR"
      ? shipment.nomorAWB || "(Belum tersedia)"
      : shipment.nomorBL || "(Belum tersedia)";

  const eta = latestPrediction
    ? formatShortDate(latestPrediction.predictedETA)
    : "Menunggu jadwal";

  const lokasi = latestLog?.lokasiAktual || shipment.portOfLoading;

  const replacements: Record<string, string> = {
    "{{nama_customer}}": customer.nama,
    "{{nomor_booking}}": shipment.idShipment,
    "{{rute}}": rute,
    "{{eta}}": eta,
    "{{nomor_awb_bl}}": nomorAwbBl,
    "{{lokasi}}": lokasi,
  };

  let subject = template.emailSubject;
  let body = template.emailBody;

  for (const [token, value] of Object.entries(replacements)) {
    subject = subject.split(token).join(value);
    body = body.split(token).join(value);
  }

  if (documents && documents.length > 0 && template.tahapanStatus === "Booking") {
    const docNames = documents.map((d) => d.namaFile).join(", ");
    body += `\n\nDokumen terlampir: ${docNames}`;
  }

  const trackingUrl = buildPublicTrackingUrl(shipment.idShipment);
  if (includeTrackingLink) {
    body += `\n\nTautan pelacakan publik: ${trackingUrl}`;
  }

  return { subject, body, trackingUrl };
}

export interface SendEmailResult {
  delivered: boolean;
  errorMessage: string | null;
  provider: "gmail" | "resend" | "simulation";
}

/**
 * Mengirim email melalui:
 * 1. Gmail SMTP (nodemailer) jika GMAIL_USER & GMAIL_APP_PASSWORD terisi (bisa kirim ke semua email gratis).
 * 2. Resend jika RESEND_API_KEY terisi.
 * 3. Simulasi lokal bila keduanya belum diisi (domain ".invalid" disimulasikan gagal).
 */
export async function dispatchEmail(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<SendEmailResult> {
  const recipient = params.to.trim();
  const activeProvider: SendEmailResult["provider"] = isGmailSmtpConfigured()
    ? "gmail"
    : isResendConfigured()
      ? "resend"
      : "simulation";

  if (!isValidEmail(recipient)) {
    return {
      delivered: false,
      errorMessage: "Alamat email penerima tidak valid.",
      provider: activeProvider,
    };
  }

  // 1. Prioritas utama: Gmail SMTP (Gratis tanpa domain, bisa kirim ke semua penerima)
  if (isGmailSmtpConfigured()) {
    try {
      const gmailUser = process.env.GMAIL_USER!.trim();
      const gmailAppPassword = process.env.GMAIL_APP_PASSWORD!.replace(/\s+/g, "");
      const senderName =
        process.env.GMAIL_FROM_NAME?.trim() || "PT HGINDO Logistics";

      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailAppPassword,
        },
      });

      await transporter.sendMail({
        from: `${senderName} <${gmailUser}>`,
        to: recipient,
        subject: params.subject,
        text: params.body,
      });

      return {
        delivered: true,
        errorMessage: null,
        provider: "gmail",
      };
    } catch (err) {
      return {
        delivered: false,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Gagal mengirim email melalui Gmail SMTP.",
        provider: "gmail",
      };
    }
  }

  // 2. Simulasi bila Resend juga belum dikonfigurasi
  if (!isResendConfigured()) {
    // Mode simulasi lokal: email berakhiran .invalid disimulasikan gagal untuk uji UC-07/UC-09/UC-10
    if (recipient.toLowerCase().endsWith(".invalid")) {
      return {
        delivered: false,
        errorMessage: "Alamat tujuan tidak ditemukan (simulasi bounce).",
        provider: "simulation",
      };
    }
    return {
      delivered: true,
      errorMessage: null,
      provider: "simulation",
    };
  }

  // 3. Resend API
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const from =
      process.env.RESEND_FROM_EMAIL ||
      "PT HGINDO Logistics <onboarding@resend.dev>";

    const { error } = await resend.emails.send({
      from,
      to: [recipient],
      subject: params.subject,
      text: params.body,
    });

    if (error) {
      return {
        delivered: false,
        errorMessage: error.message || "Gagal mengirim email melalui Resend.",
        provider: "resend",
      };
    }

    return {
      delivered: true,
      errorMessage: null,
      provider: "resend",
    };
  } catch (err) {
    return {
      delivered: false,
      errorMessage:
        err instanceof Error ? err.message : "Koneksi layanan email bermasalah.",
      provider: "resend",
    };
  }
}
