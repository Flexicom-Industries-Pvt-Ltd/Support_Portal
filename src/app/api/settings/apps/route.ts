import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { canManagePortalSettings, getSessionUser } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { extractClientMeta, logSupportAudit } from "@/lib/audit";
import { generateAppApiKey } from "@/lib/crypto";
import { z } from "zod";

export const dynamic = "force-dynamic";

const CreateAppSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,32}$/, "Code must be 2-32 uppercase letters, numbers, or underscores."),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).optional(),
  baseUrl: z.string().trim().url().optional().or(z.literal("")),
  notifyEmail: z.string().trim().email().optional().or(z.literal("")),
});

const PatchAppSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean().optional(),
  rotateKey: z.boolean().optional(),
  notifyEmail: z.string().trim().email().optional().or(z.literal("")),
  baseUrl: z.string().trim().url().optional().or(z.literal("")),
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(240).optional().or(z.literal("")),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const apps = await db.connectedApp.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { tickets: true } } },
  });

  return apiSuccess(
    apps.map((a) => ({
      id: a.id,
      code: a.code,
      name: a.name,
      description: a.description,
      baseUrl: a.baseUrl,
      apiKeyPrefix: a.apiKeyPrefix,
      notifyEmail: a.notifyEmail,
      isActive: a.isActive,
      ticketCount: a._count.tickets,
      createdAt: a.createdAt.toISOString(),
    }))
  );
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const { ipAddress, userAgent } = extractClientMeta(request.headers);
  const body = await request.json().catch(() => null);
  const parsed = CreateAppSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid app data.", 400);
  }

  const existing = await db.connectedApp.findUnique({ where: { code: parsed.data.code } });
  if (existing) {
    return apiError(`App code ${parsed.data.code} already exists.`, 409);
  }

  const keyInfo = generateAppApiKey(parsed.data.code);
  const app = await db.connectedApp.create({
    data: {
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description || null,
      baseUrl: parsed.data.baseUrl || null,
      notifyEmail: parsed.data.notifyEmail || null,
      apiKeyHash: keyInfo.keyHash,
      apiKeyPrefix: keyInfo.keyPrefix,
    },
  });

  await logSupportAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "CONNECTED_APP_CREATED",
    targetType: "ConnectedApp",
    targetId: app.code,
    ipAddress,
    userAgent,
  });

  return apiSuccess(
    {
      app: {
        id: app.id,
        code: app.code,
        name: app.name,
        apiKeyPrefix: app.apiKeyPrefix,
      },
      rawApiKey: keyInfo.rawKey,
    },
    201
  );
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const { ipAddress, userAgent } = extractClientMeta(request.headers);
  const body = await request.json().catch(() => null);
  const parsed = PatchAppSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid update.", 400);
  }

  const app = await db.connectedApp.findUnique({ where: { id: parsed.data.id } });
  if (!app) return apiError("Connected app not found.", 404);

  let rawApiKey: string | undefined;
  const data: Record<string, unknown> = {};
  if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.description !== undefined) data.description = parsed.data.description || null;
  if (parsed.data.baseUrl !== undefined) data.baseUrl = parsed.data.baseUrl || null;
  if (parsed.data.notifyEmail !== undefined) data.notifyEmail = parsed.data.notifyEmail || null;
  if (parsed.data.rotateKey) {
    const keyInfo = generateAppApiKey(app.code);
    rawApiKey = keyInfo.rawKey;
    data.apiKeyHash = keyInfo.keyHash;
    data.apiKeyPrefix = keyInfo.keyPrefix;
  }

  const updated = await db.connectedApp.update({
    where: { id: app.id },
    data,
  });

  await logSupportAudit({
    userId: user.id,
    actorEmail: user.email,
    action: parsed.data.rotateKey ? "CONNECTED_APP_KEY_ROTATED" : "CONNECTED_APP_UPDATED",
    targetType: "ConnectedApp",
    targetId: app.code,
    ipAddress,
    userAgent,
  });

  return apiSuccess({
    app: {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      isActive: updated.isActive,
      apiKeyPrefix: updated.apiKeyPrefix,
      notifyEmail: updated.notifyEmail,
      baseUrl: updated.baseUrl,
    },
    ...(rawApiKey ? { rawApiKey } : {}),
  });
}
