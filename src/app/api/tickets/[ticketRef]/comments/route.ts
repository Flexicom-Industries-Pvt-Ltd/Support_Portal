import { NextRequest } from "next/server";
import { TicketStatus } from "@/generated/prisma";
import { canRespondToTickets, getSessionUser } from "@/lib/auth";
import { apiError, apiSuccess, ApiError } from "@/lib/api-response";
import { extractClientMeta } from "@/lib/audit";
import { resolvePublicBaseUrl } from "@/lib/url";
import { detectSafeImageType, MAX_ATTACHMENT_BYTES } from "@/lib/crypto";
import { TicketService, ValidatedUpload } from "@/services/ticket.service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const CommentSchema = z.object({
  body: z.string().trim().min(2, "Message cannot be empty.").max(5000),
  isInternal: z.boolean().default(false),
  sendEmail: z.boolean().default(true),
  nextStatus: z.nativeEnum(TicketStatus).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ ticketRef: string }> }
) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canRespondToTickets(user.role)) {
    return apiError("Viewer role cannot post ticket replies.", 403);
  }

  const { ticketRef } = await context.params;
  const { ipAddress, userAgent } = extractClientMeta(request.headers);

  try {
    const contentType = request.headers.get("content-type") || "";
    let fields: Record<string, unknown> = {};
    let attachment: ValidatedUpload | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      fields = {
        body: String(fd.get("body") || ""),
        isInternal: fd.get("isInternal") === "true",
        sendEmail: fd.get("sendEmail") !== "false",
        nextStatus: String(fd.get("nextStatus") || "") || undefined,
      };
      const file = fd.get("attachment");
      if (file && file instanceof File && file.size > 0) {
        if (file.size > MAX_ATTACHMENT_BYTES) {
          return apiError("Attachment must be 3 MB or smaller.", 400);
        }
        const buf = Buffer.from(await file.arrayBuffer());
        const detected = detectSafeImageType(buf);
        if (!detected) return apiError("Only PNG, JPEG, or WebP images are supported.", 400);
        attachment = {
          filename: `reply-${Date.now()}.${detected.ext}`,
          content: buf,
          contentType: detected.mime,
        };
      }
    } else {
      fields = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    }

    const parsed = CommentSchema.safeParse(fields);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Invalid reply fields.", 400);
    }

    const result = await TicketService.postAgentReply({
      ticketRef,
      agentUserId: user.id,
      agentName: user.name,
      agentEmail: user.email,
      body: parsed.data.body,
      isInternal: parsed.data.isInternal,
      sendEmail: parsed.data.sendEmail,
      nextStatus: parsed.data.nextStatus,
      attachment,
      ipAddress,
      userAgent,
      baseUrl: resolvePublicBaseUrl(request.headers),
    });

    return apiSuccess(
      {
        ...result,
        comment: {
          ...result.comment,
          createdAt: result.comment.createdAt.toISOString(),
        },
      },
      201
    );
  } catch (err) {
    if (err instanceof ApiError) {
      return apiError(err.message, err.statusCode, { code: err.code });
    }
    console.error("[Ticket Comment POST] Error:", err);
    return apiError("Failed to post reply.", 500);
  }
}
