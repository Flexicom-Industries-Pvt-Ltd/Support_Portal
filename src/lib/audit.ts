import { db } from "@/lib/db";

export async function logSupportAudit(params: {
  userId?: string | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId: params.userId || null,
        actorEmail: params.actorEmail,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId || null,
        details: params.details ? (params.details as any) : undefined,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent || null,
      },
    });
  } catch (err) {
    console.warn("[Support Audit] Failed to write AuditLog:", err);
  }
}

export function extractClientMeta(headers: Headers): {
  ipAddress: string;
  userAgent: string | null;
} {
  const ipAddress =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown";
  const userAgent = headers.get("user-agent");
  return { ipAddress, userAgent };
}
