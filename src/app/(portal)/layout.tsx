import { TicketStatus } from "@/generated/prisma";
import { db } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { PortalShell } from "@/components/PortalShell";

export const dynamic = "force-dynamic";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireSessionUser();
  const activeTicketCount = await db.supportTicket.count({
    where: {
      status: {
        in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.WAITING_ON_USER],
      },
    },
  });

  return (
    <PortalShell user={user} activeTicketCount={activeTicketCount}>
      {children}
    </PortalShell>
  );
}
