import { TrackTicketClient } from "@/components/TrackTicketClient";

export const dynamic = "force-dynamic";

export default async function TrackTicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ ticketRef: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { ticketRef } = await params;
  const sp = await searchParams;
  return <TrackTicketClient ticketRef={ticketRef} token={sp.t || ""} />;
}
