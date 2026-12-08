import { listCustomers } from "@/lib/repository";
import { CreateBookingForm } from "./CreateBookingForm";

export const dynamic = "force-dynamic";

export default async function BuatBookingPage() {
  const customers = await listCustomers();
  return <CreateBookingForm customers={customers} />;
}
