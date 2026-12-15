import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { verifyDerivedTrackingToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const trackingToken = url.searchParams.get("t");

  const attachment = await db.supportTicketAttachment.findUnique({
    where: { id },
    include: {
      ticket: {
        select: { ticketRef: true, reporterEmail: true },
      },
      comment: {
        select: { isInternal: true },
      },
    },
  });

  if (!attachment) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const sessionUser = await getSessionUser();
  const hasValidTrack =
    !attachment.comment?.isInternal &&
    verifyDerivedTrackingToken(
      trackingToken,
      attachment.ticket.ticketRef,
      attachment.ticket.reporterEmail
    );

  if (!sessionUser && !hasValidTrack) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return new NextResponse(Buffer.from(attachment.data), {
    status: 200,
    headers: {
      "Content-Type": attachment.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${attachment.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
