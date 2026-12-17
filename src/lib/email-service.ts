import { promises as dns } from "node:dns";
import tls from "node:tls";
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

const RESERVED_INVALID_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "localhost",
  "invalid",
  "test",
]);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("DNS_TIMEOUT")), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Memverifikasi email penerima sebelum dikirim:
 * 1. Tidak kosong dan sesuai format email standar.
 * 2. Bukan domain dummy/reserved (.invalid, .test, example.com, dll.).
 * 3. Domain memiliki DNS MX record aktif (atau A/AAAA fallback sesuai RFC 5321).
 */
async function verifyRecipientEmail(
  recipient: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!recipient) {
    return { ok: false, reason: "Alamat email penerima tidak tersedia." };
  }

  if (!isValidEmail(recipient)) {
    return { ok: false, reason: "Format alamat email penerima tidak valid." };
  }

  const domain = recipient.split("@")[1]?.toLowerCase() ?? "";
  if (
    !domain ||
    RESERVED_INVALID_DOMAINS.has(domain) ||
    domain.endsWith(".invalid") ||
    domain.endsWith(".test") ||
    domain.endsWith(".example") ||
    domain.endsWith(".localhost")
  ) {
    return {
      ok: false,
      reason: `Domain email "${domain || recipient}" tidak valid atau tidak terdaftar.`,
    };
  }

  try {
    const mxRecords = await withTimeout(dns.resolveMx(domain), 4000);
    const validMx = mxRecords.filter(
      (r) => r.exchange && r.exchange.trim() !== "" && r.exchange.trim() !== "."
    );
    if (validMx.length > 0) {
      return { ok: true };
    }
    return {
      ok: false,
      reason: `Domain email "${domain}" tidak memiliki server penerima email (MX record tidak ditemukan).`,
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    // Jika domain tidak punya MX, cek fallback A/AAAA record (RFC 5321)
    if (code === "ENODATA") {
      try {
        const aRecords = await withTimeout(dns.resolve4(domain), 3000);
        if (aRecords.length > 0) return { ok: true };
      } catch {
        // Lanjut dianggap gagal jika A record juga tidak ada
      }
      return {
        ok: false,
        reason: `Domain email "${domain}" tidak memiliki server penerima email (MX/A record tidak ditemukan).`,
      };
    }

    if (code === "ENOTFOUND" || code === "NXDOMAIN") {
      return {
        ok: false,
        reason: `Domain email "${domain}" tidak ditemukan / tidak terdaftar.`,
      };
    }

    // Jika DNS timeout / gangguan jaringan sementara (mis. environment offline),
    // biarkan provider email menangani agar tidak memblokir pengiriman sah.
    return { ok: true };
  }
}

function escapeImapString(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/**
 * Mengecek inbox Gmail pengirim (read-only via IMAP TLS port 993) selama beberapa detik
 * setelah pengiriman untuk mendeteksi pantulan otomatis (bounce) dari mailer-daemon
 * seperti "550 5.1.1 Address not found" pada alamat @gmail.com / provider lain yang tidak ada.
 */
async function checkGmailBounceViaImap(params: {
  gmailUser: string;
  gmailAppPassword: string;
  recipient: string;
  sentAtMs: number;
}): Promise<string | null> {
  const { gmailUser, gmailAppPassword, recipient, sentAtMs } = params;
  const recipientLower = recipient.toLowerCase();

  // Format tanggal IMAP: DD-Mon-YYYY (contoh: 17-Dec-2026)
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const d = new Date(sentAtMs - 24 * 60 * 60 * 1000);
  const sinceDate = `${String(d.getUTCDate()).padStart(2, "0")}-${months[d.getUTCMonth()]}-${d.getUTCFullYear()}`;

  const queryOnce = (): Promise<string | null> =>
    new Promise((resolve) => {
      let settled = false;
      const done = (val: string | null) => {
        if (settled) return;
        settled = true;
        try {
          socket.destroy();
        } catch {
          // ignore
        }
        resolve(val);
      };

      const timer = setTimeout(() => done(null), 5000);

      const socket = tls.connect(
        {
          host: "imap.gmail.com",
          port: 993,
          servername: "imap.gmail.com",
        },
        () => {
          // Tunggu greeting * OK
        }
      );

      socket.setEncoding("utf8");
      let buffer = "";
      let step: "GREETING" | "LOGIN" | "EXAMINE" | "SEARCH" | "FETCH" | "DONE" =
        "GREETING";
      let searchIds: string[] = [];

      const sendCmd = (cmd: string) => {
        try {
          socket.write(`${cmd}\r\n`);
        } catch {
          clearTimeout(timer);
          done(null);
        }
      };

      socket.on("data", (chunk: string) => {
        buffer += chunk;

        if (step === "GREETING" && buffer.includes("\r\n")) {
          buffer = "";
          step = "LOGIN";
          sendCmd(
            `A1 LOGIN "${escapeImapString(gmailUser)}" "${escapeImapString(
              gmailAppPassword
            )}"`
          );
          return;
        }

        if (step === "LOGIN" && /A1 (OK|NO|BAD)/.test(buffer)) {
          if (!/A1 OK/.test(buffer)) {
            clearTimeout(timer);
            done(null);
            return;
          }
          buffer = "";
          step = "EXAMINE";
          sendCmd("A2 EXAMINE INBOX");
          return;
        }

        if (step === "EXAMINE" && /A2 (OK|NO|BAD)/.test(buffer)) {
          if (!/A2 OK/.test(buffer)) {
            clearTimeout(timer);
            done(null);
            return;
          }
          buffer = "";
          step = "SEARCH";
          sendCmd(
            `A3 SEARCH SINCE ${sinceDate} FROM "mailer-daemon" TEXT "${escapeImapString(
              recipientLower
            )}"`
          );
          return;
        }

        if (step === "SEARCH" && /A3 (OK|NO|BAD)/.test(buffer)) {
          const match = buffer.match(/\* SEARCH([^\r\n]*)/i);
          if (match && match[1].trim()) {
            searchIds = match[1].trim().split(/\s+/).filter(Boolean);
          }
          if (searchIds.length === 0) {
            step = "DONE";
            sendCmd("A5 LOGOUT");
            clearTimeout(timer);
            done(null);
            return;
          }
          const latestId = searchIds[searchIds.length - 1];
          buffer = "";
          step = "FETCH";
          sendCmd(`A4 FETCH ${latestId} (INTERNALDATE BODY.PEEK[TEXT]<0.1200>)`);
          return;
        }

        if (step === "FETCH" && /A4 (OK|NO|BAD)/.test(buffer)) {
          const raw = buffer;
          step = "DONE";
          sendCmd("A5 LOGOUT");
          clearTimeout(timer);

          const lowerRaw = raw.toLowerCase();
          const hasRecipient = lowerRaw.includes(recipientLower);
          const isBounceMsg =
            lowerRaw.includes("address not found") ||
            lowerRaw.includes("550") ||
            lowerRaw.includes("5.1.1") ||
            lowerRaw.includes("does not exist") ||
            lowerRaw.includes("delivery incomplete") ||
            lowerRaw.includes("undeliverable") ||
            lowerRaw.includes("couldn't be delivered");

          if (hasRecipient && isBounceMsg) {
            done(
              `Alamat email ${recipient} tidak ditemukan / tidak tersedia (550 5.1.1 Address not found — ditolak oleh server penerima).`
            );
            return;
          }
          done(null);
        }
      });

      socket.on("error", () => {
        clearTimeout(timer);
        done(null);
      });
    });

  // Tunggu 2.8 detik agar bounce cepat dari Gmail (biasanya 1-3 detik) sempat masuk
  await new Promise((r) => setTimeout(r, 2800));
  const firstCheck = await queryOnce();
  if (firstCheck) return firstCheck;

  // Cek ulang sekali lagi setelah 2.5 detik tambahan
  await new Promise((r) => setTimeout(r, 2500));
  return queryOnce();
}

/**
 * Mengirim email melalui:
 * 1. Gmail SMTP (nodemailer) jika GMAIL_USER & GMAIL_APP_PASSWORD terisi (bisa kirim ke semua email gratis).
 * 2. Resend jika RESEND_API_KEY terisi.
 * 3. Simulasi lokal bila keduanya belum diisi.
 */
export async function dispatchEmail(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<SendEmailResult> {
  const recipient = (params.to ?? "").trim();
  const activeProvider: SendEmailResult["provider"] = isGmailSmtpConfigured()
    ? "gmail"
    : isResendConfigured()
      ? "resend"
      : "simulation";

  const verification = await verifyRecipientEmail(recipient);
  if (!verification.ok) {
    return {
      delivered: false,
      errorMessage: verification.reason,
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

      const info = await transporter.sendMail({
        from: `${senderName} <${gmailUser}>`,
        replyTo: gmailUser,
        to: recipient,
        subject: params.subject,
        text: params.body,
        html,
      });

      if (Array.isArray(info.rejected) && info.rejected.length > 0) {
        return {
          delivered: false,
          errorMessage: `Alamat email ${recipient} ditolak oleh server SMTP tujuan.`,
          provider: "gmail",
        };
      }

      // Verifikasi pantulan cepat (bounce 550 5.1.1) di inbox pengirim via IMAP TLS
      const bounceError = await checkGmailBounceViaImap({
        gmailUser,
        gmailAppPassword,
        recipient,
        sentAtMs: Date.now(),
      });
      if (bounceError) {
        return {
          delivered: false,
          errorMessage: bounceError,
          provider: "gmail",
        };
      }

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
