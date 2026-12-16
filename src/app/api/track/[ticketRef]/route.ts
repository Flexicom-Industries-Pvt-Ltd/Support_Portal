import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiSuccess, ApiError } from "@/lib/api-response";
import { extractClientMeta } from "@/lib/audit";
import { resolvePublicBaseUrl } from "@/lib/url";
import { verifyDerivedTrackingToken } from "@/lib/crypto";
import { TicketService } from "@/services/ticket.service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const ReplySchema = z.object({
  token: z.string().min(10),
  body: z.string().trim().min(2, "Reply cannot be empty.").max(4000),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ ticketRef: string }> }
) {
  const { ticketRef } = await context.params;
  const token = new URL(request.url).searchParams.get("t");

  const ticket = await db.supportTicket.findUnique({
    where: { ticketRef },
    include: {
      assignedTo: { select: { name: true, designation: true } },
      attachments: {
        where: { commentId: null },
        select: { id: true, filename: true, mimeType: true, sizeBytes: true },
      },
      comments: {
        where: { isInternal: false },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          authorType: true,
          authorName: true,
          body: true,
          createdAt: true,
          attachments: {
            select: { id: true, filename: true, mimeType: true, sizeBytes: true },
          },
        },
      },
    },
  });

  if (!ticket || !verifyDerivedTrackingToken(token, ticket.ticketRef, ticket.reporterEmail)) {
    return apiError("Invalid or expired ticket tracking link.", 404);
  }

  return apiSuccess({
    ticketRef: ticket.ticketRef,
    sourceAppName: ticket.sourceAppName,
    subject: ticket.subject,
    description: ticket.description,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    reporterName: ticket.reporterName,
    reporterEmail: ticket.reporterEmail,
    assignedToName: ticket.assignedTo?.name || "IT Support Queue",
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    resolvedAt: ticket.resolvedAt?.toISOString() || null,
    attachments: ticket.attachments,
    comments: ticket.comments.map((c) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
    })),
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ ticketRef: string }> }
) {
  const { ticketRef } = await context.params;
  const { ipAddress, userAgent } = extractClientMeta(request.headers);

  const body = await request.json().catch(() => null);
  const parsed = ReplySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid reply payload.", 400);
  }

  const ticket = await db.supportTicket.findUnique({
    where: { ticketRef },
    select: { ticketRef: true, reporterEmail: true },
  });
  if (!ticket || !verifyDerivedTrackingToken(parsed.data.token, ticket.ticketRef, ticket.reporterEmail)) {
    return apiError("Invalid or expired ticket tracking link.", 403);
  }

  try {
    const res = await TicketService.postRequesterReply({
      ticketRef,
      body: parsed.data.body,
      ipAddress,
      userAgent,
      baseUrl: resolvePublicBaseUrl(request.headers),
    });
    return apiSuccess(res, 201);
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.statusCode);
    return apiError("Failed to post reply.", 500);
  }
}
