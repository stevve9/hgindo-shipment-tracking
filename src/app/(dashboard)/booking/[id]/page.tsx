import Link from "next/link";
import { notFound } from "next/navigation";
import { getShipmentDetail } from "@/lib/booking-repository";
import { renderEmailFromTemplate } from "@/lib/email-service";
import { listOverseasAgents } from "@/lib/repository";
import { BookingDetailClient } from "./BookingDetailClient";

export const dynamic = "force-dynamic";

export default async function DetailBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const { created } = await searchParams;

  const [detail, overseasAgents] = await Promise.all([
    getShipmentDetail(id),
    listOverseasAgents(),
  ]);

  if (!detail) {
    notFound();
  }

  const confirmationPreview =
    detail.bookingTemplate && detail.customer
      ? renderEmailFromTemplate({
          template: detail.bookingTemplate,
          shipment: detail.shipment,
          customer: detail.customer,
          latestPrediction: detail.latestPrediction,
          latestLog: detail.statusLogs[0] ?? null,
          documents: detail.documents,
          includeTrackingLink: true,
        })
      : null;

  return (
    <div>
      <p className="hint" style={{ marginTop: 0, marginBottom: "10px" }}>
        <Link href="/booking">← Kembali ke Daftar Booking</Link>
      </p>
      <BookingDetailClient
        initialDetail={detail}
        overseasAgents={overseasAgents}
        initialConfirmationPreview={
          confirmationPreview
            ? {
                subject: confirmationPreview.subject,
                body: confirmationPreview.body,
              }
            : null
        }
        justCreated={created === "1"}
      />
    </div>
  );
}
