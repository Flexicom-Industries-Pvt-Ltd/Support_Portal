import { NextRequest } from "next/server";
import { canManagePortalSettings, getSessionUser } from "@/lib/auth";
import { apiError, apiSuccess, ApiError } from "@/lib/api-response";
import { extractClientMeta, logSupportAudit } from "@/lib/audit";
import { SmtpSettingsSchema, SupportMailService } from "@/services/mail.service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const TestSchema = z.object({
  to: z.string().trim().email("Enter a valid test recipient email."),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const reveal = new URL(request.url).searchParams.get("reveal") === "1";
  if (reveal) {
    const { ipAddress, userAgent } = extractClientMeta(request.headers);
    const runtime = await SupportMailService.getRuntimeConfig();
    await logSupportAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "SMTP_PASSWORD_REVEALED",
      targetType: "SystemSetting",
      targetId: "SMTP_PASS",
      ipAddress,
      userAgent,
    });
    return apiSuccess({ password: runtime.pass });
  }

  const settings = await SupportMailService.getPublicSettings();
  return apiSuccess(settings);
}

export async function PUT(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const { ipAddress, userAgent } = extractClientMeta(request.headers);
  const body = await request.json().catch(() => null);
  const parsed = SmtpSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid SMTP settings.", 400);
  }

  try {
    const saved = await SupportMailService.saveSettings(parsed.data);
    await logSupportAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "SMTP_SETTINGS_UPDATED",
      targetType: "SystemSetting",
      targetId: "SMTP",
      details: {
        enabled: saved.enabled,
        host: saved.host,
        port: saved.port,
        supportEmail: saved.supportEmail,
      },
      ipAddress,
      userAgent,
    });
    return apiSuccess(saved);
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.statusCode);
    return apiError("Failed to save SMTP settings.", 500);
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const body = await request.json().catch(() => null);
  const parsed = TestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid test recipient.", 400);
  }

  try {
    const res = await SupportMailService.sendTestEmail(parsed.data.to);
    return apiSuccess(res);
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.statusCode);
    return apiError("SMTP test failed.", 502);
  }
}
