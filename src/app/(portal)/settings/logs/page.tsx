import { redirect } from "next/navigation";
import { format } from "date-fns";
import { Activity } from "lucide-react";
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
    <div className="space-y-4">
      <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3.5">
        <div className="h-9 w-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
          <Activity className="h-4 w-4" />
        </div>
        <div>
          <h1 className="text-base font-bold text-slate-900">Support Portal Audit Trail</h1>
          <p className="text-xs text-slate-500">
            Traceable log of ticket ingestion, email replies, status updates, API keys, and logins.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Target</th>
                <th className="py-2.5 px-3">IP Address</th>
                <th className="py-2.5 pl-3 pr-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pl-4 pr-3 whitespace-nowrap text-slate-600 tabular-nums">
                    {format(l.createdAt, "dd MMM yyyy, hh:mm:ss a")}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-800">{l.actorEmail}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-sky-800">
                    {l.action}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                    {l.targetType}{l.targetId ? `:${l.targetId}` : ""}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                    {l.ipAddress || "-"}
                  </td>
                  <td className="py-2.5 pl-3 pr-4 max-w-[300px] truncate text-[11px] text-slate-500 font-mono">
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
