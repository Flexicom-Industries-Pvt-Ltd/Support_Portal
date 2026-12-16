import { NextRequest } from "next/server";
import { TicketCategory, TicketPriority, TicketStatus } from "@/generated/prisma";
import { db } from "@/lib/db";
import { canRespondToTickets, getSessionUser } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { extractClientMeta, logSupportAudit } from "@/lib/audit";
import { deriveTrackingToken } from "@/lib/crypto";
import { resolvePublicBaseUrl } from "@/lib/url";
import { z } from "zod";

export const dynamic = "force-dynamic";

const UpdateTicketSchema = z.object({
  status: z.nativeEnum(TicketStatus).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  category: z.nativeEnum(TicketCategory).optional(),
  assignedToId: z.string().nullable().optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ ticketRef: string }> }
) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);

  const { ticketRef } = await context.params;
  const ticket = await db.supportTicket.findUnique({
    where: { ticketRef },
    include: {
      app: { select: { id: true, code: true, name: true, baseUrl: true } },
      assignedTo: { select: { id: true, name: true, email: true, designation: true } },
      attachments: {
        where: { commentId: null },
        select: { id: true, filename: true, mimeType: true, sizeBytes: true, createdAt: true },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          authorUser: { select: { id: true, name: true, role: true } },
          attachments: {
            select: { id: true, filename: true, mimeType: true, sizeBytes: true },
          },
        },
      },
    },
  });

  if (!ticket) return apiError("Ticket not found.", 404);

  const trackingToken = deriveTrackingToken(ticket.ticketRef, ticket.reporterEmail);
  const baseUrl = resolvePublicBaseUrl(request.headers);

  const agents = await db.user.findMany({
    where: { isActive: true, role: { in: ["SUPERADMIN", "IT_ADMIN", "SUPPORT_AGENT"] } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, role: true },
  });

  return apiSuccess({
    ticket: {
      ...ticket,
      trackingUrl: `${baseUrl}/track/${ticket.ticketRef}?t=${encodeURIComponent(trackingToken)}`,
      slaDueAt: ticket.slaDueAt?.toISOString() || null,
      firstRespondedAt: ticket.firstRespondedAt?.toISOString() || null,
      resolvedAt: ticket.resolvedAt?.toISOString() || null,
      closedAt: ticket.closedAt?.toISOString() || null,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
      comments: ticket.comments.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
      })),
    },
    agents,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ ticketRef: string }> }
) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canRespondToTickets(user.role)) {
    return apiError("Your role has read-only ticket access.", 403);
  }

  const { ticketRef } = await context.params;
  const { ipAddress, userAgent } = extractClientMeta(request.headers);

  const body = await request.json().catch(() => null);
  const parsed = UpdateTicketSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid update payload.", 400);
  }

  const existing = await db.supportTicket.findUnique({ where: { ticketRef } });
  if (!existing) return apiError("Ticket not found.", 404);

  const now = new Date();
  const data: Record<string, unknown> = {};
  if (parsed.data.status !== undefined) {
    data.status = parsed.data.status;
    if (parsed.data.status === TicketStatus.RESOLVED) data.resolvedAt = existing.resolvedAt || now;
    if (parsed.data.status === TicketStatus.CLOSED) data.closedAt = existing.closedAt || now;
    if (parsed.data.status === TicketStatus.OPEN || parsed.data.status === TicketStatus.IN_PROGRESS) {
      data.resolvedAt = null;
      data.closedAt = null;
    }
  }
  if (parsed.data.priority !== undefined) data.priority = parsed.data.priority;
  if (parsed.data.category !== undefined) data.category = parsed.data.category;
  if (parsed.data.assignedToId !== undefined) data.assignedToId = parsed.data.assignedToId;

  const updated = await db.supportTicket.update({
    where: { ticketRef },
    data,
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  });

  await logSupportAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "TICKET_UPDATED",
    targetType: "SupportTicket",
    targetId: ticketRef,
    details: {
      before: {
        status: existing.status,
        priority: existing.priority,
        category: existing.category,
        assignedToId: existing.assignedToId,
      },
      after: {
        status: updated.status,
        priority: updated.priority,
        category: updated.category,
        assignedToId: updated.assignedToId,
      },
    },
    ipAddress,
    userAgent,
  });

  return apiSuccess({
    ...updated,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
    resolvedAt: updated.resolvedAt?.toISOString() || null,
    closedAt: updated.closedAt?.toISOString() || null,
  });
}
