import Link from "next/link";
import { format } from "date-fns";
import {
  AlertTriangle,
  AppWindow,
  ArrowRight,
  CheckCircle2,
  Clock,
  Inbox,
  Timer,
} from "lucide-react";
import { TicketPriority, TicketStatus } from "@/generated/prisma";
import { db } from "@/lib/db";
import { priorityPillClass, statusLabel, statusPillClass } from "@/components/TicketBadges";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const [
    openCount,
    inProgressCount,
    waitingCount,
    resolvedCount,
    urgentCount,
    unassignedCount,
    appGroups,
    recentTickets,
    respondedSample,
  ] = await Promise.all([
    db.supportTicket.count({ where: { status: TicketStatus.OPEN } }),
    db.supportTicket.count({ where: { status: TicketStatus.IN_PROGRESS } }),
    db.supportTicket.count({ where: { status: TicketStatus.WAITING_ON_USER } }),
    db.supportTicket.count({
      where: { status: { in: [TicketStatus.RESOLVED, TicketStatus.CLOSED] } },
    }),
    db.supportTicket.count({
      where: {
        priority: TicketPriority.URGENT,
        status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] },
      },
    }),
    db.supportTicket.count({
      where: {
        assignedToId: null,
        status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] },
      },
    }),
    db.supportTicket.groupBy({
      by: ["sourceAppCode", "sourceAppName", "status"],
      _count: { _all: true },
    }),
    db.supportTicket.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 8,
      include: {
        assignedTo: { select: { name: true } },
      },
    }),
    db.supportTicket.findMany({
      where: { firstRespondedAt: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { createdAt: true, firstRespondedAt: true },
    }),
  ]);

  let avgResponseMins = 0;
  if (respondedSample.length > 0) {
    const totalMs = respondedSample.reduce((sum, r) => {
      if (!r.firstRespondedAt) return sum;
      return sum + Math.max(0, r.firstRespondedAt.getTime() - r.createdAt.getTime());
    }, 0);
    avgResponseMins = Math.round(totalMs / respondedSample.length / 60000);
  }

  const perAppMap = new Map<
    string,
    { code: string; name: string; active: number; total: number }
  >();
  for (const row of appGroups) {
    const entry = perAppMap.get(row.sourceAppCode) || {
      code: row.sourceAppCode,
      name: row.sourceAppName,
      active: 0,
      total: 0,
    };
    entry.total += row._count._all;
    if (row.status === "OPEN" || row.status === "IN_PROGRESS" || row.status === "WAITING_ON_USER") {
      entry.active += row._count._all;
    }
    perAppMap.set(row.sourceAppCode, entry);
  }
  const perAppList = Array.from(perAppMap.values()).sort((a, b) => b.active - a.active || b.total - a.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">IT Support Overview</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live multi-ERP service desk status, backlog, and response health.
          </p>
        </div>

        <Link
          href="/tickets"
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
        >
          <span>Open Full Ticket Queue</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <Link href="/tickets?status=OPEN" className="bg-white border border-slate-200 hover:border-sky-300 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Open Queue</span>
            <Inbox className="h-3.5 w-3.5 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{openCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Awaiting triage</div>
        </Link>

        <Link href="/tickets?status=IN_PROGRESS" className="bg-white border border-slate-200 hover:border-indigo-300 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>In Progress</span>
            <Clock className="h-3.5 w-3.5 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-700 tabular-nums">{inProgressCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Being worked on</div>
        </Link>

        <Link href="/tickets?status=WAITING_ON_USER" className="bg-white border border-slate-200 hover:border-amber-300 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Waiting User</span>
            <Timer className="h-3.5 w-3.5 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">{waitingCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Pending reply</div>
        </Link>

        <Link href="/tickets?priority=URGENT" className="bg-white border border-rose-200 bg-rose-50/40 hover:border-rose-300 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-rose-700">
            <span>Urgent Active</span>
            <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">{urgentCount}</div>
          <div className="text-[11px] text-rose-600/80 mt-0.5">{unassignedCount} unassigned</div>
        </Link>

        <Link href="/tickets?status=RESOLVED" className="bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Resolved</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">{resolvedCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Completed archive</div>
        </Link>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Avg Response</span>
            <Clock className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {respondedSample.length > 0 ? `${avgResponseMins}m` : "—"}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">First IT reply time</div>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Queue */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Latest Incoming Tickets</h2>
            <Link href="/tickets" className="text-xs font-medium text-sky-600 hover:underline">
              View All
            </Link>
          </div>
          {recentTickets.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No tickets logged yet. Tickets from connected ERPs will appear here automatically.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/${t.ticketRef}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-slate-700">{t.ticketRef}</span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                        {t.sourceAppName}
                      </span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${priorityPillClass(t.priority)}`}>
                        {t.priority}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 truncate mt-1">
                      {t.subject}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {t.reporterName} • {format(t.createdAt, "dd MMM, hh:mm a")}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${statusPillClass(t.status)}`}>
                      {statusLabel(t.status)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* ERP App Volume */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tickets by Connected ERP</h2>
            <AppWindow className="h-4 w-4 text-slate-400" />
          </div>
          {perAppList.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No app traffic yet. Connect ERPs under Settings → Connected ERPs.
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {perAppList.map((app) => (
                <Link
                  key={app.code}
                  href={`/tickets?app=${encodeURIComponent(app.code)}`}
                  className="block p-3 rounded-lg border border-slate-200 hover:border-sky-300 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{app.name}</span>
                    <span className="font-mono text-[11px] text-slate-500">{app.code}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-sky-700 font-semibold">{app.active} active</span>
                    <span className="text-slate-500">{app.total} total</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
