import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShipmentDetail } from "@/lib/booking-repository";
import { renderEmailFromTemplate } from "@/lib/email-service";
import { listOverseasAgents } from "@/lib/repository";
import { buildPublicTrackingUrl } from "@/lib/tracking-token";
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

  const trackingUrl = buildPublicTrackingUrl(detail.shipment.idShipment);

  return (
    <div>
      <div style={{ marginBottom: "14px" }}>
        <Link href="/booking" className="back-link">
          <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
          Kembali ke Daftar Booking
        </Link>
      </div>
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
        trackingUrl={trackingUrl}
        justCreated={created === "1"}
      />
    </div>
  );
}
