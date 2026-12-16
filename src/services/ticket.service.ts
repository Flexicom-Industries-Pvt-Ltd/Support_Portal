import {
  CommentAuthorType,
  Prisma,
  TicketCategory,
  TicketPriority,
  TicketSource,
  TicketStatus,
} from "@/generated/prisma";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api-response";
import { logSupportAudit } from "@/lib/audit";
import { deriveTrackingToken, hashTrackingToken } from "@/lib/crypto";
import {
  buildAgentReplyEmail,
  buildNewTicketItAlertEmail,
  buildReporterReceiptEmail,
  buildRequesterFollowupEmail,
} from "@/lib/mail-templates";
import { resolvePublicBaseUrl } from "@/lib/url";
import { SupportMailService } from "@/services/mail.service";

export interface ValidatedUpload {
  filename: string;
  content: Buffer;
  contentType: string;
}

const SLA_HOURS_BY_PRIORITY: Record<TicketPriority, number> = {
  URGENT: 2,
  HIGH: 8,
  MEDIUM: 24,
  LOW: 48,
};

function sanitizeHeaderName(val: string): string {
  return val.replace(/[\r\n"<>]/g, " ").trim().slice(0, 80);
}

async function generateTicketRef(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getFullYear();
  const counterId = `ticket_${year}`;
  const updated = await tx.supportCounter.upsert({
    where: { id: counterId },
    update: { seq: { increment: 1 } },
    create: { id: counterId, seq: 1 },
  });
  return `SUP-${year}-${String(updated.seq).padStart(4, "0")}`;
}

export class TicketService {
  static async createTicket(params: {
    appId?: string | null;
    sourceAppCode?: string;
    sourceAppName?: string;
    source?: TicketSource;
    subject: string;
    description: string;
    category?: TicketCategory;
    priority?: TicketPriority;
    reporterName: string;
    reporterEmail: string;
    reporterRole?: string | null;
    pageUrl?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    actorUserId?: string | null;
    attachment?: ValidatedUpload | null;
    baseUrl?: string;
  }) {
    const cleanName = sanitizeHeaderName(params.reporterName) || "ERP User";
    const cleanEmail = params.reporterEmail.trim().toLowerCase();
    const priority = params.priority || TicketPriority.MEDIUM;
    const category = params.category || TicketCategory.OTHER;
    const slaDueAt = new Date(Date.now() + SLA_HOURS_BY_PRIORITY[priority] * 3600 * 1000);

    const created = await db.$transaction(async (tx) => {
      const ticketRef = await generateTicketRef(tx);
      const token = deriveTrackingToken(ticketRef, cleanEmail);
      const tokenHash = hashTrackingToken(token);

      const ticket = await tx.supportTicket.create({
        data: {
          ticketRef,
          appId: params.appId || null,
          sourceAppCode: (params.sourceAppCode || "DIRECT").toUpperCase(),
          sourceAppName: params.sourceAppName || "Support Portal",
          source: params.source || TicketSource.PORTAL,
          subject: params.subject.trim(),
          description: params.description.trim(),
          category,
          priority,
          status: TicketStatus.OPEN,
          reporterName: cleanName,
          reporterEmail: cleanEmail,
          reporterRole: params.reporterRole || null,
          pageUrl: params.pageUrl || null,
          ipAddress: params.ipAddress || null,
          userAgent: params.userAgent || null,
          trackingTokenHash: tokenHash,
          slaDueAt,
          attachments: params.attachment
            ? {
                create: {
                  filename: params.attachment.filename,
                  mimeType: params.attachment.contentType,
                  sizeBytes: params.attachment.content.byteLength,
                  data: new Uint8Array(params.attachment.content),
                },
              }
            : undefined,
        },
        include: {
          app: { select: { notifyEmail: true, name: true, code: true } },
        },
      });

      return { ticket, trackingToken: token };
    });

    const baseUrl = params.baseUrl || resolvePublicBaseUrl();
    const trackingUrl = `${baseUrl}/track/${created.ticket.ticketRef}?t=${encodeURIComponent(
      created.trackingToken
    )}`;
    const portalUrl = `${baseUrl}/tickets/${created.ticket.ticketRef}`;

    const cfg = await SupportMailService.getRuntimeConfig();
    const itRecipient = (created.ticket.app?.notifyEmail || cfg.supportEmail || "").trim();

    let deliveredToIt = false;
    let deliveredToReporter = false;
    let emailWarning: string | null = null;

    if (cfg.enabled && itRecipient) {
      try {
        const alertEmail = buildNewTicketItAlertEmail({
          ticketRef: created.ticket.ticketRef,
          sourceAppName: created.ticket.sourceAppName,
          subject: created.ticket.subject,
          description: created.ticket.description,
          priority: created.ticket.priority,
          category: created.ticket.category,
          reporterName: cleanName,
          reporterEmail: cleanEmail,
          reporterRole: created.ticket.reporterRole,
          pageUrl: created.ticket.pageUrl,
          ipAddress: created.ticket.ipAddress,
          portalUrl,
          attachmentFilename: params.attachment?.filename || null,
        });

        await SupportMailService.sendMail({
          to: itRecipient,
          replyTo: `"${cleanName}" <${cleanEmail}>`,
          subject: `[${created.ticket.ticketRef}] [${created.ticket.sourceAppName}] ${created.ticket.subject}`,
          html: alertEmail.html,
          text: alertEmail.text,
          attachments: [
            ...alertEmail.inlineAttachments,
            ...(params.attachment ? [params.attachment] : []),
          ],
        });
        deliveredToIt = true;
      } catch (err) {
        emailWarning = err instanceof Error ? err.message : "Failed to notify IT email";
      }

      // Send non-blocking receipt + tracking link to reporter
      try {
        const receipt = buildReporterReceiptEmail({
          ticketRef: created.ticket.ticketRef,
          sourceAppName: created.ticket.sourceAppName,
          subject: created.ticket.subject,
          reporterName: cleanName,
          trackingUrl,
        });
        await SupportMailService.sendMail({
          to: cleanEmail,
          replyTo: itRecipient,
          subject: `[${created.ticket.ticketRef}] Ticket Logged: ${created.ticket.subject}`,
          html: receipt.html,
          text: receipt.text,
          attachments: receipt.inlineAttachments,
        });
        deliveredToReporter = true;
      } catch {
        // Confirmation receipt failure never blocks ticket creation
      }
    } else if (!cfg.enabled) {
      emailWarning = "Ticket stored in portal; SMTP relay is currently disabled.";
    } else {
      emailWarning = "Ticket stored in portal; no IT Support recipient email configured.";
    }

    await logSupportAudit({
      userId: params.actorUserId || null,
      actorEmail: cleanEmail,
      action: "TICKET_CREATED",
      targetType: "SupportTicket",
      targetId: created.ticket.ticketRef,
      details: {
        sourceAppCode: created.ticket.sourceAppCode,
        priority: created.ticket.priority,
        category: created.ticket.category,
        deliveredToIt,
        deliveredToReporter,
        emailWarning,
      },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      id: created.ticket.id,
      ticketRef: created.ticket.ticketRef,
      trackingUrl,
      portalUrl,
      deliveredByEmail: deliveredToIt,
      deliveredToReporter,
      recipientEmail: itRecipient,
      supportPhone: cfg.supportPhone,
      emailWarning,
    };
  }

  static async postAgentReply(params: {
    ticketRef: string;
    agentUserId: string;
    agentName: string;
    agentEmail: string;
    body: string;
    isInternal: boolean;
    sendEmail: boolean;
    nextStatus?: TicketStatus;
    attachment?: ValidatedUpload | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    baseUrl?: string;
  }) {
    const ticket = await db.supportTicket.findUnique({
      where: { ticketRef: params.ticketRef },
      include: { app: { select: { notifyEmail: true } } },
    });
    if (!ticket) {
      throw new ApiError("Support ticket not found.", 404);
    }

    const baseUrl = params.baseUrl || resolvePublicBaseUrl();
    const token = deriveTrackingToken(ticket.ticketRef, ticket.reporterEmail);
    const trackingUrl = `${baseUrl}/track/${ticket.ticketRef}?t=${encodeURIComponent(token)}`;

    const targetStatus: TicketStatus =
      params.nextStatus ||
      (!params.isInternal && ticket.status === TicketStatus.OPEN
        ? TicketStatus.IN_PROGRESS
        : ticket.status);

    let emailDelivered = false;
    let emailedTo: string | null = null;
    let emailError: string | null = null;

    if (!params.isInternal && params.sendEmail) {
      const cfg = await SupportMailService.getRuntimeConfig();
      const itReplyTo = (ticket.app?.notifyEmail || cfg.supportEmail || cfg.fromEmail || cfg.user || "").trim();
      const rendered = buildAgentReplyEmail({
        ticketRef: ticket.ticketRef,
        subject: ticket.subject,
        reporterName: ticket.reporterName,
        agentName: params.agentName,
        status: targetStatus,
        replyBody: params.body.trim(),
        trackingUrl,
      });

      // Throws typed 422 / 502 if SMTP is disabled or fails when user explicitly chose "Send Reply Email"
      await SupportMailService.sendMail({
        to: ticket.reporterEmail,
        replyTo: itReplyTo || undefined,
        subject: `Re: [${ticket.ticketRef}] ${ticket.subject}`,
        html: rendered.html,
        text: rendered.text,
        attachments: [
          ...rendered.inlineAttachments,
          ...(params.attachment ? [params.attachment] : []),
        ],
      });
      emailDelivered = true;
      emailedTo = ticket.reporterEmail;
    }

    const now = new Date();
    const statusDates: Partial<Prisma.SupportTicketUncheckedUpdateInput> = {};
    if (!params.isInternal && !ticket.firstRespondedAt) statusDates.firstRespondedAt = now;
    if (targetStatus === TicketStatus.RESOLVED && !ticket.resolvedAt) statusDates.resolvedAt = now;
    if (targetStatus === TicketStatus.CLOSED && !ticket.closedAt) statusDates.closedAt = now;
    if (targetStatus === TicketStatus.OPEN || targetStatus === TicketStatus.IN_PROGRESS) {
      if (ticket.status === TicketStatus.RESOLVED || ticket.status === TicketStatus.CLOSED) {
        statusDates.resolvedAt = null;
        statusDates.closedAt = null;
      }
    }

    const [comment, updatedTicket] = await db.$transaction([
      db.supportTicketComment.create({
        data: {
          ticketId: ticket.id,
          authorType: CommentAuthorType.IT_AGENT,
          authorUserId: params.agentUserId,
          authorName: params.agentName,
          authorEmail: params.agentEmail,
          body: params.body.trim(),
          isInternal: params.isInternal,
          emailedTo,
          emailDelivered,
          attachments: params.attachment
            ? {
                create: {
                  ticketId: ticket.id,
                  filename: params.attachment.filename,
                  mimeType: params.attachment.contentType,
                  sizeBytes: params.attachment.content.byteLength,
                  data: new Uint8Array(params.attachment.content),
                },
              }
            : undefined,
        },
        include: {
          attachments: {
            select: { id: true, filename: true, mimeType: true, sizeBytes: true },
          },
        },
      }),
      db.supportTicket.update({
        where: { id: ticket.id },
        data: {
          status: targetStatus,
          assignedToId: ticket.assignedToId || params.agentUserId,
          ...statusDates,
        },
      }),
    ]);

    await logSupportAudit({
      userId: params.agentUserId,
      actorEmail: params.agentEmail,
      action: params.isInternal ? "TICKET_INTERNAL_NOTE" : "TICKET_REPLY_SENT",
      targetType: "SupportTicket",
      targetId: ticket.ticketRef,
      details: {
        commentId: comment.id,
        nextStatus: targetStatus,
        emailDelivered,
        emailedTo,
        emailError,
      },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return { comment, ticket: updatedTicket, emailDelivered, emailedTo };
  }

  static async postRequesterReply(params: {
    ticketRef: string;
    body: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    baseUrl?: string;
  }) {
    const ticket = await db.supportTicket.findUnique({
      where: { ticketRef: params.ticketRef },
      include: { app: { select: { notifyEmail: true } } },
    });
    if (!ticket) throw new ApiError("Support ticket not found.", 404);
    if (ticket.status === TicketStatus.CLOSED) {
      throw new ApiError("This ticket is closed. Please submit a new support request.", 409);
    }

    const nextStatus =
      ticket.status === TicketStatus.WAITING_ON_USER || ticket.status === TicketStatus.RESOLVED
        ? TicketStatus.OPEN
        : ticket.status;

    const [comment] = await db.$transaction([
      db.supportTicketComment.create({
        data: {
          ticketId: ticket.id,
          authorType: CommentAuthorType.REQUESTER,
          authorName: ticket.reporterName,
          authorEmail: ticket.reporterEmail,
          body: params.body.trim(),
          isInternal: false,
        },
      }),
      db.supportTicket.update({
        where: { id: ticket.id },
        data: { status: nextStatus, resolvedAt: nextStatus === TicketStatus.OPEN ? null : undefined },
      }),
    ]);

    const cfg = await SupportMailService.getRuntimeConfig();
    const itRecipient = (ticket.app?.notifyEmail || cfg.supportEmail || "").trim();
    if (cfg.enabled && itRecipient) {
      const baseUrl = params.baseUrl || resolvePublicBaseUrl();
      const portalUrl = `${baseUrl}/tickets/${ticket.ticketRef}`;
      const rendered = buildRequesterFollowupEmail({
        ticketRef: ticket.ticketRef,
        sourceAppName: ticket.sourceAppName,
        subject: ticket.subject,
        reporterName: ticket.reporterName,
        reporterEmail: ticket.reporterEmail,
        replyBody: params.body.trim(),
        portalUrl,
      });
      await SupportMailService.sendMail({
        to: itRecipient,
        replyTo: `"${sanitizeHeaderName(ticket.reporterName)}" <${ticket.reporterEmail}>`,
        subject: `Re: [${ticket.ticketRef}] User follow-up: ${ticket.subject}`,
        html: rendered.html,
        text: rendered.text,
        attachments: rendered.inlineAttachments,
      }).catch(() => {});
    }

    await logSupportAudit({
      actorEmail: ticket.reporterEmail,
      action: "TICKET_REQUESTER_REPLY",
      targetType: "SupportTicket",
      targetId: ticket.ticketRef,
      details: { commentId: comment.id, nextStatus },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return { comment, status: nextStatus };
  }
}
