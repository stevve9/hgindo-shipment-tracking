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

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Mengubah teks email ter-render menjadi format HTML korporat PT HGINDO yang
 * ringan, aman untuk Gmail/Outlook, dan ramah filter anti-spam (multipart HTML + text).
 */
export function buildCorporateEmailHtml(params: {
  subject: string;
  body: string;
}): string {
  const rawLines = params.body.replace(/\r\n/g, "\n").split("\n");
  let trackingUrl: string | null = null;
  const contentLines: string[] = [];

  for (const line of rawLines) {
    const urlMatch = line.match(
      /^(?:Tautan\s+(?:pelacakan\s+publik|tracking)[^:]*:\s*)(https?:\/\/\S+)\s*$/i
    );
    if (urlMatch) {
      trackingUrl = urlMatch[1];
      continue;
    }
    contentLines.push(line);
  }

  // Kelompokkan baris konten menjadi paragraf normal & kotak ringkasan key-value (Rute:, ETA:, dll.)
  const blocks: string[] = [];
  let kvBuffer: { key: string; val: string }[] = [];
  let paraBuffer: string[] = [];

  const flushPara = () => {
    if (paraBuffer.length === 0) return;
    const htmlLines = paraBuffer.map((l) => escapeHtml(l)).join("<br />");
    blocks.push(
      `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.62;color:#27272a;">${htmlLines}</p>`
    );
    paraBuffer = [];
  };

  const flushKv = () => {
    if (kvBuffer.length === 0) return;
    const rows = kvBuffer
      .map(
        ({ key, val }) =>
          `<tr><td style="padding:3px 0;font-size:13px;line-height:1.55;color:#71717a;width:155px;vertical-align:top;">${escapeHtml(
            key
          )}</td><td style="padding:3px 0;font-size:13px;line-height:1.55;color:#18181b;font-weight:600;vertical-align:top;">${escapeHtml(
            val
          )}</td></tr>`
      )
      .join("");
    blocks.push(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;background:#fafafa;border:1px solid #e4e4e7;border-radius:6px;"><tr><td style="padding:11px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr></table>`
    );
    kvBuffer = [];
  };

  for (const rawLine of contentLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushPara();
      flushKv();
      continue;
    }

    const kvMatch = trimmed.match(
      /^(Rute|Nomor AWB\/BL|Estimasi tiba \(ETA\)|ETA|Dokumen terlampir|Status terakhir|Sisa free time|Skor risiko)\s*:\s*(.+)$/i
    );
    if (kvMatch) {
      flushPara();
      kvBuffer.push({ key: kvMatch[1], val: kvMatch[2] });
    } else {
      flushKv();
      paraBuffer.push(trimmed);
    }
  }
  flushPara();
  flushKv();

  const badgeLabel = params.subject.toLowerCase().includes("konfirmasi booking")
    ? "Konfirmasi Booking"
    : params.subject.toLowerCase().includes("peringatan") ||
        params.subject.toLowerCase().includes("demurrage")
      ? "Peringatan Risiko"
      : "Notifikasi Pengiriman";

  const ctaSection = trackingUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 6px 0;"><tr><td style="border-radius:6px;background:#1d4ed8;"><a href="${escapeHtml(
        trackingUrl
      )}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 18px;font-size:13.5px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">Lacak Status Pengiriman</a></td></tr></table>`
    : "";

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="padding:16px 22px;border-bottom:1px solid #e4e4e7;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <div style="font-size:15px;font-weight:700;color:#0b1d51;letter-spacing:-0.01em;">PT HGINDO</div>
                    <div style="font-size:11.5px;color:#71717a;margin-top:2px;">PT Hubungan Global Indonesia &middot; Freight Forwarding</div>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;font-size:11px;font-weight:600;color:#1d4ed8;background-color:#eff6ff;border:1px solid #bfdbfe;padding:3px 10px;border-radius:99px;white-space:nowrap;">${escapeHtml(
                      badgeLabel
                    )}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 22px 18px 22px;">
              ${blocks.join("\n              ")}
              ${ctaSection}
            </td>
          </tr>
          <tr>
            <td style="padding:13px 22px;background-color:#fafafa;border-top:1px solid #e4e4e7;font-size:11.5px;line-height:1.55;color:#71717a;">
              Email ini dikirim oleh Sistem Informasi Pelacakan Pengiriman <strong style="color:#3f3f46;">PT Hubungan Global Indonesia (HGINDO)</strong>. Jika ada pertanyaan mengenai dokumen atau jadwal kargo, silakan balas email ini secara langsung.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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

  const html = buildCorporateEmailHtml({
    subject: params.subject,
    body: params.body,
  });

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
        replyTo: gmailUser,
        to: recipient,
        subject: params.subject,
        text: params.body,
        html,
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
      html,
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
