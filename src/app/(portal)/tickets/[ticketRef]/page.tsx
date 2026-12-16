import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { resolvePublicBaseUrl } from "@/lib/url";
import { db } from "@/lib/db";
import { canRespondToTickets, requireSessionUser } from "@/lib/auth";
import { deriveTrackingToken } from "@/lib/crypto";
import { TicketDetailClient, TicketDetailData } from "@/components/TicketDetailClient";

export const dynamic = "force-dynamic";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ ticketRef: string }>;
}) {
  const user = await requireSessionUser();
  const { ticketRef } = await params;

  const ticket = await db.supportTicket.findUnique({
    where: { ticketRef },
    include: {
      attachments: {
        where: { commentId: null },
        select: { id: true, filename: true, mimeType: true, sizeBytes: true },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          attachments: {
            select: { id: true, filename: true, mimeType: true, sizeBytes: true },
          },
        },
      },
    },
  });

  if (!ticket) notFound();

  const agents = await db.user.findMany({
    where: { isActive: true, role: { in: ["SUPERADMIN", "IT_ADMIN", "SUPPORT_AGENT"] } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, role: true },
  });

  const hdrs = await headers();
  const baseUrl = resolvePublicBaseUrl(hdrs);
  const token = deriveTrackingToken(ticket.ticketRef, ticket.reporterEmail);

  const initialTicket: TicketDetailData = {
    id: ticket.id,
    ticketRef: ticket.ticketRef,
    sourceAppCode: ticket.sourceAppCode,
    sourceAppName: ticket.sourceAppName,
    source: ticket.source,
    subject: ticket.subject,
    description: ticket.description,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    reporterName: ticket.reporterName,
    reporterEmail: ticket.reporterEmail,
    reporterRole: ticket.reporterRole,
    pageUrl: ticket.pageUrl,
    ipAddress: ticket.ipAddress,
    assignedToId: ticket.assignedToId,
    trackingUrl: `${baseUrl}/track/${ticket.ticketRef}?t=${encodeURIComponent(token)}`,
    firstRespondedAt: ticket.firstRespondedAt?.toISOString() || null,
    resolvedAt: ticket.resolvedAt?.toISOString() || null,
    createdAt: ticket.createdAt.toISOString(),
    attachments: ticket.attachments,
    comments: ticket.comments.map((c) => ({
      id: c.id,
      authorType: c.authorType,
      authorName: c.authorName,
      authorEmail: c.authorEmail,
      body: c.body,
      isInternal: c.isInternal,
      emailedTo: c.emailedTo,
      emailDelivered: c.emailDelivered,
      createdAt: c.createdAt.toISOString(),
      attachments: c.attachments,
    })),
  };

  return (
    <TicketDetailClient
      initialTicket={initialTicket}
      agents={agents}
      canRespond={canRespondToTickets(user.role)}
    />
  );
}
