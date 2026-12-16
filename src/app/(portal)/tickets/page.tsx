import { Prisma, TicketPriority, TicketStatus } from "@/generated/prisma";
import { db } from "@/lib/db";
import { canRespondToTickets, requireSessionUser } from "@/lib/auth";
import { TicketsPayload, TicketsQueueClient } from "@/components/TicketsQueueClient";

export const dynamic = "force-dynamic";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; priority?: string; app?: string; q?: string }>;
}) {
  const user = await requireSessionUser();
  const sp = await searchParams;

  const initialStatus = sp.status && sp.status in TicketStatus ? sp.status : "ALL";
  const initialPriority = sp.priority && sp.priority in TicketPriority ? sp.priority : "ALL";
  const initialApp = sp.app || "ALL";
  const initialSearch = sp.q || "";

  const where: Prisma.SupportTicketWhereInput = {};
  if (initialStatus !== "ALL") where.status = initialStatus as TicketStatus;
  if (initialPriority !== "ALL") where.priority = initialPriority as TicketPriority;
  if (initialApp !== "ALL") where.sourceAppCode = initialApp;

  const [tickets, openCount, inProgressCount, waitingCount, resolvedCount, urgentOpenCount, apps, agents] =
    await Promise.all([
      db.supportTicket.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        take: 150,
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
          _count: { select: { comments: true, attachments: true } },
        },
      }),
      db.supportTicket.count({ where: { status: TicketStatus.OPEN } }),
      db.supportTicket.count({ where: { status: TicketStatus.IN_PROGRESS } }),
      db.supportTicket.count({ where: { status: TicketStatus.WAITING_ON_USER } }),
      db.supportTicket.count({
        where: { status: { in: [TicketStatus.RESOLVED, TicketStatus.CLOSED] } },
      }),
      db.supportTicket.count({
        where: {
          priority: TicketPriority.URGENT,
          status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] },
        },
      }),
      db.connectedApp.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, code: true, name: true },
      }),
      db.user.findMany({
        where: { isActive: true, role: { in: ["SUPERADMIN", "IT_ADMIN", "SUPPORT_AGENT"] } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, email: true, role: true },
      }),
    ]);

  const initialData: TicketsPayload = {
    tickets: tickets.map((t) => ({
      id: t.id,
      ticketRef: t.ticketRef,
      sourceAppCode: t.sourceAppCode,
      sourceAppName: t.sourceAppName,
      source: t.source,
      subject: t.subject,
      category: t.category,
      priority: t.priority,
      status: t.status,
      reporterName: t.reporterName,
      reporterEmail: t.reporterEmail,
      assignedTo: t.assignedTo,
      _count: t._count,
      slaDueAt: t.slaDueAt?.toISOString() || null,
      createdAt: t.createdAt.toISOString(),
    })),
    counts: {
      open: openCount,
      inProgress: inProgressCount,
      waitingOnUser: waitingCount,
      resolved: resolvedCount,
      urgentOpen: urgentOpenCount,
      total: openCount + inProgressCount + waitingCount + resolvedCount,
    },
    apps,
    agents,
  };

  return (
    <TicketsQueueClient
      initialData={initialData}
      initialStatus={initialStatus}
      initialPriority={initialPriority}
      initialApp={initialApp}
      initialSearch={initialSearch}
      canCreate={canRespondToTickets(user.role)}
    />
  );
}
