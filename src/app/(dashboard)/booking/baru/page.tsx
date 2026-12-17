import { listCustomers, listOverseasAgents } from "@/lib/repository";
import { CreateBookingForm } from "./CreateBookingForm";

export const dynamic = "force-dynamic";

export default async function BuatBookingPage() {
  const [customers, overseasAgents] = await Promise.all([
    listCustomers(),
    listOverseasAgents(),
  ]);
  return (
    <CreateBookingForm
      customers={customers}
      overseasAgents={overseasAgents}
    />
  );
}
