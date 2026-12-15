import { redirect } from "next/navigation";
import { canManagePortalSettings, requireSessionUser } from "@/lib/auth";
import { SupportMailService } from "@/services/mail.service";
import { MailSettingsClient } from "@/components/MailSettingsClient";

export const dynamic = "force-dynamic";

export default async function MailSettingsPage() {
  const user = await requireSessionUser();
  if (!canManagePortalSettings(user.role)) redirect("/");

  const initial = await SupportMailService.getPublicSettings();
  return <MailSettingsClient initial={initial} />;
}
