import { NextRequest } from "next/server";
import { TicketCategory, TicketPriority, TicketSource } from "@/generated/prisma";
import { db } from "@/lib/db";
import { apiError, apiSuccess, ApiError } from "@/lib/api-response";
import { extractClientMeta } from "@/lib/audit";
import { resolvePublicBaseUrl } from "@/lib/url";
import { detectSafeImageType, hashApiKey, MAX_ATTACHMENT_BYTES } from "@/lib/crypto";
import { TicketService, ValidatedUpload } from "@/services/ticket.service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const IngestSchema = z.object({
  reporterName: z.string().trim().min(2).max(80),
  reporterEmail: z.string().trim().email().max(150),
  reporterRole: z.string().trim().max(80).optional(),
  subject: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(5000),
  category: z.nativeEnum(TicketCategory).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  source: z.nativeEnum(TicketSource).optional(),
  pageUrl: z.string().trim().max(300).optional(),
  clientIp: z.string().trim().max(64).optional(),
});

export async function POST(request: NextRequest) {
  const rawAppKey = request.headers.get("x-app-key") || "";
  if (!rawAppKey) {
    return apiError("Missing X-App-Key header.", 401);
  }

  const app = await db.connectedApp.findUnique({
    where: { apiKeyHash: hashApiKey(rawAppKey) },
  });
  if (!app || !app.isActive) {
    return apiError("Invalid or disabled application API key.", 403);
  }

  const { ipAddress, userAgent } = extractClientMeta(request.headers);

  try {
    const contentType = request.headers.get("content-type") || "";
    let rawFields: Record<string, unknown> = {};
    let attachment: ValidatedUpload | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      rawFields = {
        reporterName: String(fd.get("reporterName") || ""),
        reporterEmail: String(fd.get("reporterEmail") || ""),
        reporterRole: String(fd.get("reporterRole") || "") || undefined,
        subject: String(fd.get("subject") || ""),
        description: String(fd.get("description") || fd.get("message") || ""),
        category: String(fd.get("category") || "") || undefined,
        priority: String(fd.get("priority") || "") || undefined,
        source: String(fd.get("source") || "") || undefined,
        pageUrl: String(fd.get("pageUrl") || "") || undefined,
        clientIp: String(fd.get("clientIp") || "") || undefined,
      };

      const rawFile = fd.get("screenshot");
      if (rawFile && rawFile instanceof File && rawFile.size > 0) {
        if (rawFile.size > MAX_ATTACHMENT_BYTES) {
          return apiError("Screenshot must be 3 MB or smaller.", 400);
        }
        const buf = Buffer.from(await rawFile.arrayBuffer());
        const detected = detectSafeImageType(buf);
        if (!detected) {
          return apiError("Only PNG, JPEG, or WebP screenshots are accepted.", 400);
        }
        const safeBase =
          (rawFile.name || "screenshot")
            .replace(/\.[^.]+$/, "")
            .replace(/[^a-zA-Z0-9_-]/g, "_")
            .slice(0, 40) || "screenshot";
        attachment = {
          filename: `${safeBase}.${detected.ext}`,
          content: buf,
          contentType: detected.mime,
        };
      }
    } else {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") {
        return apiError("Invalid request payload.", 400);
      }
      rawFields = body;
      if (typeof body.screenshotBase64 === "string" && body.screenshotBase64.length > 0) {
        const b64 = body.screenshotBase64.replace(/^data:image\/\w+;base64,/, "");
        const buf = Buffer.from(b64, "base64");
        if (buf.byteLength > MAX_ATTACHMENT_BYTES) {
          return apiError("Screenshot must be 3 MB or smaller.", 400);
        }
        const detected = detectSafeImageType(buf);
        if (!detected) {
          return apiError("Only PNG, JPEG, or WebP screenshots are accepted.", 400);
        }
        attachment = {
          filename: `screenshot.${detected.ext}`,
          content: buf,
          contentType: detected.mime,
        };
      }
    }

    const parsed = IngestSchema.safeParse(rawFields);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Invalid ticket fields.", 400);
    }

    const result = await TicketService.createTicket({
      appId: app.id,
      sourceAppCode: app.code,
      sourceAppName: app.name,
      source:
        parsed.data.source ||
        (parsed.data.pageUrl?.includes("/login") ? TicketSource.LOGIN : TicketSource.IN_APP),
      subject: parsed.data.subject,
      description: parsed.data.description,
      category: parsed.data.category,
      priority: parsed.data.priority,
      reporterName: parsed.data.reporterName,
      reporterEmail: parsed.data.reporterEmail,
      reporterRole: parsed.data.reporterRole,
      pageUrl: parsed.data.pageUrl,
      ipAddress: parsed.data.clientIp || ipAddress,
      userAgent,
      attachment,
      baseUrl: resolvePublicBaseUrl(request.headers),
    });

    return apiSuccess(result, 201);
  } catch (err) {
    if (err instanceof ApiError) {
      return apiError(err.message, err.statusCode, { code: err.code });
    }
    console.error("[Ingest Ticket API] Error:", err);
    return apiError("Failed to create support ticket.", 500);
  }
}
