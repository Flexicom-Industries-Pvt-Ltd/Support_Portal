import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { canManagePortalSettings, requireSessionUser } from "@/lib/auth";
import { UsersSettingsClient } from "@/components/UsersSettingsClient";

export const dynamic = "force-dynamic";

export default async function UsersSettingsPage() {
  const user = await requireSessionUser();
  if (!canManagePortalSettings(user.role)) redirect("/");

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
      _count: { select: { assignedTickets: true } },
    },
  });

  return (
    <UsersSettingsClient
      canCreateSuperadmin={user.role === "SUPERADMIN"}
      initialUsers={users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        designation: u.designation,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt?.toISOString() || null,
        assignedCount: u._count.assignedTickets,
      }))}
    />
  );
}
