import { NextRequest } from "next/server";
import {
  Prisma,
  TicketCategory,
  TicketPriority,
  TicketSource,
  TicketStatus,
} from "@/generated/prisma";
import { db } from "@/lib/db";
import { canRespondToTickets, getSessionUser } from "@/lib/auth";
import { apiError, apiSuccess, ApiError } from "@/lib/api-response";
import { extractClientMeta } from "@/lib/audit";
import { resolvePublicBaseUrl } from "@/lib/url";
import { detectSafeImageType, MAX_ATTACHMENT_BYTES } from "@/lib/crypto";
import { TicketService, ValidatedUpload } from "@/services/ticket.service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const CreateTicketSchema = z.object({
  sourceAppCode: z.string().trim().max(40).optional(),
  subject: z.string().trim().min(3, "Subject must be at least 3 characters.").max(140),
  description: z.string().trim().min(10, "Describe the issue in at least 10 characters.").max(5000),
  category: z.nativeEnum(TicketCategory).default(TicketCategory.OTHER),
  priority: z.nativeEnum(TicketPriority).default(TicketPriority.MEDIUM),
  reporterName: z.string().trim().min(2).max(80).optional(),
  reporterEmail: z.string().trim().email().max(150).optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);

  const sp = new URL(request.url).searchParams;
  const status = sp.get("status");
  const priority = sp.get("priority");
  const category = sp.get("category");
  const appCode = sp.get("app");
  const assignee = sp.get("assignee");
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");
  const q = (sp.get("q") || "").trim();

  const where: Prisma.SupportTicketWhereInput = {};
  if (status && status !== "ALL" && status in TicketStatus) {
    where.status = status as TicketStatus;
  }
  if (priority && priority !== "ALL" && priority in TicketPriority) {
    where.priority = priority as TicketPriority;
  }
  if (category && category !== "ALL" && category in TicketCategory) {
    where.category = category as TicketCategory;
  }
  if (appCode && appCode !== "ALL") {
    where.sourceAppCode = appCode;
  }
  if (assignee === "UNASSIGNED") {
    where.assignedToId = null;
  } else if (assignee === "MINE") {
    where.assignedToId = user.id;
  } else if (assignee && assignee !== "ALL") {
    where.assignedToId = assignee;
  }
  if (dateFrom || dateTo) {
    where.createdAt = {
      ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
      ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
    };
  }
  if (q) {
    where.OR = [
      { ticketRef: { contains: q, mode: "insensitive" } },
      { subject: { contains: q, mode: "insensitive" } },
      { reporterName: { contains: q, mode: "insensitive" } },
      { reporterEmail: { contains: q, mode: "insensitive" } },
      { sourceAppName: { contains: q, mode: "insensitive" } },
    ];
  }

  const [
    tickets,
    openCount,
    inProgressCount,
    waitingCount,
    resolvedCount,
    urgentOpenCount,
    apps,
    agents,
    appBreakdown,
  ] = await Promise.all([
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
    db.supportTicket.groupBy({
      by: ["sourceAppCode", "sourceAppName"],
      _count: { _all: true },
    }),
  ]);

  return apiSuccess({
    tickets: tickets.map((t) => ({
      ...t,
      slaDueAt: t.slaDueAt?.toISOString() || null,
      firstRespondedAt: t.firstRespondedAt?.toISOString() || null,
      resolvedAt: t.resolvedAt?.toISOString() || null,
      closedAt: t.closedAt?.toISOString() || null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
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
    appBreakdown: appBreakdown.map((b) => ({
      code: b.sourceAppCode,
      name: b.sourceAppName,
      count: b._count._all,
    })),
  });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canRespondToTickets(user.role)) {
    return apiError("Viewer role cannot create tickets from triage queue.", 403);
  }

  const { ipAddress, userAgent } = extractClientMeta(request.headers);

  try {
    const contentType = request.headers.get("content-type") || "";
    let fieldsObj: Record<string, unknown> = {};
    let attachment: ValidatedUpload | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      fieldsObj = {
        sourceAppCode: String(fd.get("sourceAppCode") || "") || undefined,
        subject: String(fd.get("subject") || ""),
        description: String(fd.get("description") || ""),
        category: String(fd.get("category") || "OTHER"),
        priority: String(fd.get("priority") || "MEDIUM"),
        reporterName: String(fd.get("reporterName") || "") || undefined,
        reporterEmail: String(fd.get("reporterEmail") || "") || undefined,
      };
      const file = fd.get("screenshot");
      if (file && file instanceof File && file.size > 0) {
        if (file.size > MAX_ATTACHMENT_BYTES) {
          return apiError("Screenshot must be 3 MB or smaller.", 400);
        }
        const buf = Buffer.from(await file.arrayBuffer());
        const detected = detectSafeImageType(buf);
        if (!detected) return apiError("Only PNG, JPEG, or WebP screenshots allowed.", 400);
        attachment = {
          filename: `screenshot.${detected.ext}`,
          content: buf,
          contentType: detected.mime,
        };
      }
    } else {
      fieldsObj = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    }

    const parsed = CreateTicketSchema.safeParse(fieldsObj);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Invalid input.", 400);
    }

    let appRecord: { id: string; code: string; name: string } | null = null;
    if (parsed.data.sourceAppCode && parsed.data.sourceAppCode !== "DIRECT") {
      appRecord = await db.connectedApp.findUnique({
        where: { code: parsed.data.sourceAppCode.toUpperCase() },
        select: { id: true, code: true, name: true },
      });
    }

    const res = await TicketService.createTicket({
      appId: appRecord?.id || null,
      sourceAppCode: appRecord?.code || "DIRECT",
      sourceAppName: appRecord?.name || "Support Portal",
      source: TicketSource.PORTAL,
      subject: parsed.data.subject,
      description: parsed.data.description,
      category: parsed.data.category,
      priority: parsed.data.priority,
      reporterName: parsed.data.reporterName || user.name,
      reporterEmail: parsed.data.reporterEmail || user.email,
      reporterRole: user.role,
      actorUserId: user.id,
      ipAddress,
      userAgent,
      attachment,
      baseUrl: resolvePublicBaseUrl(request.headers),
    });

    return apiSuccess(res, 201);
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.statusCode);
    console.error("[Tickets POST] Error:", err);
    return apiError("Failed to create ticket.", 500);
  }
}
