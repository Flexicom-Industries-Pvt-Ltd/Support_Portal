import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { UserRole } from "@/generated/prisma";
import { db } from "@/lib/db";
import { canManagePortalSettings, getSessionUser } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { extractClientMeta, logSupportAudit } from "@/lib/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";

const CreateUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(150),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  role: z.nativeEnum(UserRole).default(UserRole.SUPPORT_AGENT),
  designation: z.string().trim().max(80).optional(),
});

const PatchUserSchema = z.object({
  id: z.string().min(1),
  role: z.nativeEnum(UserRole).optional(),
  designation: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
  resetPassword: z.string().min(8).max(128).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const users = await db.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      designation: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      _count: { select: { assignedTickets: true } },
    },
  });

  return apiSuccess(
    users.map((u) => ({
      ...u,
      lastLoginAt: u.lastLoginAt?.toISOString() || null,
      createdAt: u.createdAt.toISOString(),
    }))
  );
}

export async function POST(request: NextRequest) {
  const actor = await getSessionUser();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(actor.role)) return apiError("Forbidden", 403);

  const { ipAddress, userAgent } = extractClientMeta(request.headers);
  const body = await request.json().catch(() => null);
  const parsed = CreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid user fields.", 400);
  }

  if (parsed.data.role === UserRole.SUPERADMIN && actor.role !== UserRole.SUPERADMIN) {
    return apiError("Only SUPERADMIN can create another SUPERADMIN account.", 403);
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return apiError("A team member with that email already exists.", 409);

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const created = await db.user.create({
    data: {
      name: parsed.data.name,
      email,
      passwordHash,
      role: parsed.data.role,
      designation: parsed.data.designation || null,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      designation: true,
      isActive: true,
    },
  });

  await logSupportAudit({
    userId: actor.id,
    actorEmail: actor.email,
    action: "USER_CREATED",
    targetType: "User",
    targetId: created.id,
    details: { email: created.email, role: created.role },
    ipAddress,
    userAgent,
  });

  return apiSuccess(created, 201);
}

export async function PATCH(request: NextRequest) {
  const actor = await getSessionUser();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(actor.role)) return apiError("Forbidden", 403);

  const { ipAddress, userAgent } = extractClientMeta(request.headers);
  const body = await request.json().catch(() => null);
  const parsed = PatchUserSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(parsed.error.issues[0]?.message || "Invalid update payload.", 400);
  }

  const target = await db.user.findUnique({ where: { id: parsed.data.id } });
  if (!target) return apiError("User not found.", 404);

  if (target.role === UserRole.SUPERADMIN && actor.role !== UserRole.SUPERADMIN) {
    return apiError("Only SUPERADMIN can modify a SUPERADMIN account.", 403);
  }
  if (target.id === actor.id && parsed.data.isActive === false) {
    return apiError("You cannot deactivate your own active session.", 400);
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.role !== undefined) data.role = parsed.data.role;
  if (parsed.data.designation !== undefined) data.designation = parsed.data.designation || null;
  if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
  if (parsed.data.resetPassword) {
    data.passwordHash = await bcrypt.hash(parsed.data.resetPassword, 12);
  }

  const updated = await db.user.update({
    where: { id: target.id },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      designation: true,
      isActive: true,
    },
  });

  await logSupportAudit({
    userId: actor.id,
    actorEmail: actor.email,
    action: "USER_UPDATED",
    targetType: "User",
    targetId: updated.id,
    details: { email: updated.email, role: updated.role, isActive: updated.isActive },
    ipAddress,
    userAgent,
  });

  return apiSuccess(updated);
}
