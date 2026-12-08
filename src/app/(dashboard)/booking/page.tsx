import { listShipmentsWithRelations } from "@/lib/booking-repository";
import { BookingListClient } from "./BookingListClient";

export const dynamic = "force-dynamic";

export default async function DaftarBookingPage() {
  const items = await listShipmentsWithRelations();
  return <BookingListClient items={items} />;
}
