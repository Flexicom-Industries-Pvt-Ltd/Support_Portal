import { redirect } from "next/navigation";
import { format } from "date-fns";
import { db } from "@/lib/db";
import { canManagePortalSettings, requireSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  const user = await requireSessionUser();
  if (!canManagePortalSettings(user.role)) redirect("/");

  const logs = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#111111]">
          Audit Logs
        </h1>
        <p className="text-[13px] text-[#787774] mt-0.5">
          Chronological record of ticket creation, email replies, API key updates, and agent logins.
        </p>
      </div>

      <div className="bg-white border border-[#EAEAEA] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FBFBFA] border-b border-[#EAEAEA]">
              <tr className="text-left text-[10px] font-semibold uppercase tracking-[0.06em] text-[#787774]">
                <th className="py-3 pl-5 pr-3">Timestamp</th>
                <th className="py-3 px-3">Actor</th>
                <th className="py-3 px-3">Action</th>
                <th className="py-3 px-3">Target</th>
                <th className="py-3 px-3">IP Address</th>
                <th className="py-3 pl-3 pr-5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F1EE]">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-[#F9F9F8] transition-colors">
                  <td className="py-3 pl-5 pr-3 whitespace-nowrap text-[#787774] tabular-nums">
                    {format(l.createdAt, "dd MMM yyyy, hh:mm:ss a")}
                  </td>
                  <td className="py-3 px-3 font-medium text-[#111111]">{l.actorEmail}</td>
                  <td className="py-3 px-3 font-mono text-[11px] font-semibold text-[#1F6C9F]">
                    {l.action}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-[#37352F]">
                    {l.targetType}{l.targetId ? `:${l.targetId}` : ""}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-[#787774]">
                    {l.ipAddress || "-"}
                  </td>
                  <td className="py-3 pl-3 pr-5 max-w-[300px] truncate text-[11px] text-[#787774] font-mono">
                    {l.details ? JSON.stringify(l.details) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
