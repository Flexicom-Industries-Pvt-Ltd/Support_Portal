import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { canManagePortalSettings, getSessionUser } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api-response";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiError("Unauthorized", 401);
  if (!canManagePortalSettings(user.role)) return apiError("Forbidden", 403);

  const q = (new URL(request.url).searchParams.get("q") || "").trim();
  const logs = await db.auditLog.findMany({
    where: q
      ? {
          OR: [
            { actorEmail: { contains: q, mode: "insensitive" } },
            { action: { contains: q, mode: "insensitive" } },
            { targetId: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return apiSuccess(
    logs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    }))
  );
}
