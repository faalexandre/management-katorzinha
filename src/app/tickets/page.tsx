import { TicketManager } from "../../components/tickets/TicketManager";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Imprimir tickets" };

export default function TicketsPage() {
  return <TicketManager />;
}
