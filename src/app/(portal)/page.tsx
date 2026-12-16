import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  AppWindow,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Inbox,
  Timer,
} from "lucide-react";
import { TicketPriority, TicketStatus } from "@/generated/prisma";
import { db } from "@/lib/db";
import {
  getInitials,
  priorityDotClass,
  priorityPillClass,
  statusDotClass,
  statusLabel,
  statusPillClass,
} from "@/components/TicketBadges";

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
  const perAppList = Array.from(perAppMap.values()).sort((a, b) => b.total - a.total);
  const maxAppTotal = Math.max(1, ...perAppList.map((a) => a.total));

  return (
    <div className="space-y-6">
      {/* Editorial Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#111111]">
            Service Desk Overview
          </h1>
          <p className="text-[13px] text-[#787774] mt-0.5">
            Unified queue health, first-response SLA, and incoming issues across Flexicom ERPs.
          </p>
        </div>

        <Link
          href="/tickets"
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-[#111111] hover:bg-[#2F3437] text-white text-xs font-medium transition-all active:scale-[0.98]"
        >
          <span>Open Queue</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Flat Bento KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/tickets?status=OPEN"
          className="group bg-white border border-[#EAEAEA] hover:border-[#C8C8C4] rounded-xl p-4 transition-all"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-[#787774]">
            <span className="inline-flex items-center gap-1.5">
              <Inbox className="h-3.5 w-3.5 text-[#1F6C9F]" /> Open Triage
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#787774]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tracking-tight text-[#111111] tabular-nums">
              {openCount}
            </span>
            <span className="text-[11px] text-[#787774]">{unassignedCount} unassigned</span>
          </div>
        </Link>

        <Link
          href="/tickets?status=IN_PROGRESS"
          className="group bg-white border border-[#EAEAEA] hover:border-[#C8C8C4] rounded-xl p-4 transition-all"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-[#787774]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#4338CA]" /> In Progress
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#787774]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tracking-tight text-[#111111] tabular-nums">
              {inProgressCount}
            </span>
            <span className="text-[11px] text-[#787774]">{waitingCount} waiting reply</span>
          </div>
        </Link>

        <Link
          href="/tickets?priority=URGENT"
          className="group bg-white border border-[#EAEAEA] hover:border-[#C8C8C4] rounded-xl p-4 transition-all"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-[#787774]">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-[#9F2F2D]" /> Urgent Active
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#787774]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tracking-tight text-[#111111] tabular-nums">
              {urgentCount}
            </span>
            <span className="text-[11px] text-[#787774]">2h SLA target</span>
          </div>
        </Link>

        <div className="bg-white border border-[#EAEAEA] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#787774]">
            <span className="inline-flex items-center gap-1.5">
              <Timer className="h-3.5 w-3.5 text-[#346538]" /> Avg First Reply
            </span>
            <CheckCircle2 className="h-3.5 w-3.5 text-[#346538]" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tracking-tight text-[#111111] tabular-nums">
              {respondedSample.length > 0 ? `${avgResponseMins}m` : "—"}
            </span>
            <span className="text-[11px] text-[#787774]">{resolvedCount} resolved</span>
          </div>
        </div>
      </div>

      {/* Main Split Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Incoming Feed */}
        <div className="lg:col-span-2 bg-white border border-[#EAEAEA] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[#111111]">Recent Activity</h2>
            <Link
              href="/tickets"
              className="text-xs font-medium text-[#787774] hover:text-[#111111] transition-colors"
            >
              View all &rarr;
            </Link>
          </div>

          {recentTickets.length === 0 ? (
            <div className="py-12 px-6 text-center text-xs text-[#787774]">
              No tickets recorded yet. Incoming requests from connected ERPs will populate here.
            </div>
          ) : (
            <div className="divide-y divide-[#F1F1EE]">
              {recentTickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/${t.ticketRef}`}
                  className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-[#F9F9F8] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-7 w-7 rounded-md bg-[#F4F4F2] border border-[#EAEAEA] text-[10px] font-semibold text-[#37352F] flex items-center justify-center shrink-0">
                      {getInitials(t.reporterName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-medium text-[#787774]">
                          {t.ticketRef}
                        </span>
                        <span className="text-[13px] font-medium text-[#111111] truncate">
                          {t.subject}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#787774] mt-0.5 truncate">
                        {t.reporterName} &middot; {t.sourceAppName} &middot;{" "}
                        {formatDistanceToNow(t.createdAt, { addSuffix: true })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium uppercase tracking-wider ${priorityPillClass(
                        t.priority
                      )}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${priorityDotClass(t.priority)}`} />
                      {t.priority}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${statusPillClass(
                        t.status
                      )}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusDotClass(t.status)}`} />
                      {statusLabel(t.status)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* ERP Volume Distribution */}
        <div className="bg-white border border-[#EAEAEA] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[#111111]">Volume by Connected ERP</h2>
            <AppWindow className="h-4 w-4 text-[#9A9A95]" />
          </div>

          {perAppList.length === 0 ? (
            <div className="py-10 px-5 text-center text-xs text-[#787774]">
              No ticket traffic yet.
            </div>
          ) : (
            <div className="p-5 space-y-4">
              {perAppList.map((app) => {
                const widthPct = Math.max(8, Math.round((app.total / maxAppTotal) * 100));
                return (
                  <Link
                    key={app.code}
                    href={`/tickets?app=${encodeURIComponent(app.code)}`}
                    className="block group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-[#111111] group-hover:underline">
                        {app.name}
                      </span>
                      <span className="text-[11px] text-[#787774] tabular-nums">
                        {app.active} active / {app.total} total
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F4F4F2] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#111111] transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
