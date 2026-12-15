import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { canManagePortalSettings, requireSessionUser } from "@/lib/auth";
import { AppsSettingsClient } from "@/components/AppsSettingsClient";

export const dynamic = "force-dynamic";

export default async function ConnectedAppsPage() {
  const user = await requireSessionUser();
  if (!canManagePortalSettings(user.role)) redirect("/");

  const apps = await db.connectedApp.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { tickets: true } } },
  });

  return (
    <AppsSettingsClient
      initialApps={apps.map((a) => ({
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
      }))}
    />
  );
}
