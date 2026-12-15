"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Download,
  ExternalLink,
  Filter,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  categoryLabel,
  priorityPillClass,
  statusLabel,
  statusPillClass,
} from "@/components/TicketBadges";

export interface TicketListItem {
  id: string;
  ticketRef: string;
  sourceAppCode: string;
  sourceAppName: string;
  source: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  reporterName: string;
  reporterEmail: string;
  assignedTo: { id: string; name: string; email: string } | null;
  _count: { comments: number; attachments: number };
  slaDueAt: string | null;
  createdAt: string;
}

export interface TicketsPayload {
  tickets: TicketListItem[];
  counts: {
    open: number;
    inProgress: number;
    waitingOnUser: number;
    resolved: number;
    urgentOpen: number;
    total: number;
  };
  apps: Array<{ id: string; code: string; name: string }>;
  agents: Array<{ id: string; name: string; email: string; role: string }>;
}

export function TicketsQueueClient({
  initialData,
  initialStatus = "ALL",
  initialPriority = "ALL",
  initialApp = "ALL",
  canCreate,
}: {
  initialData: TicketsPayload;
  initialStatus?: string;
  initialPriority?: string;
  initialApp?: string;
  canCreate: boolean;
}) {
  const [data, setData] = useState<TicketsPayload>(initialData);
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState(initialPriority);
  const [category, setCategory] = useState("ALL");
  const [appFilter, setAppFilter] = useState(initialApp);
  const [assignee, setAssignee] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  // New Ticket Modal
  const [newOpen, setNewOpen] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState("ERP_BUG");
  const [newPriority, setNewPriority] = useState("MEDIUM");
  const [newAppCode, setNewAppCode] = useState("DIRECT");
  const [newReporterName, setNewReporterName] = useState("");
  const [newReporterEmail, setNewReporterEmail] = useState("");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  const fetchTickets = useCallback(
    async (opts?: {
      nextStatus?: string;
      nextPriority?: string;
      nextCategory?: string;
      nextApp?: string;
      nextAssignee?: string;
    }) => {
      setLoading(true);
      try {
        const p = new URLSearchParams();
        const st = opts?.nextStatus ?? status;
        const pr = opts?.nextPriority ?? priority;
        const ct = opts?.nextCategory ?? category;
        const ap = opts?.nextApp ?? appFilter;
        const ag = opts?.nextAssignee ?? assignee;
        if (st !== "ALL") p.set("status", st);
        if (pr !== "ALL") p.set("priority", pr);
        if (ct !== "ALL") p.set("category", ct);
        if (ap !== "ALL") p.set("app", ap);
        if (ag !== "ALL") p.set("assignee", ag);

        const res = await fetch(`/api/tickets?${p.toString()}`, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "Failed to load tickets.");
        setData(json.data);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to refresh queue.");
      } finally {
        setLoading(false);
      }
    },
    [status, priority, category, appFilter, assignee]
  );

  const visibleTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.tickets;
    return data.tickets.filter(
      (t) =>
        t.ticketRef.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.reporterName.toLowerCase().includes(q) ||
        t.reporterEmail.toLowerCase().includes(q) ||
        t.sourceAppName.toLowerCase().includes(q)
    );
  }, [data.tickets, search]);

  const handleExportExcel = async () => {
    if (visibleTickets.length === 0) {
      toast.info("No tickets match current filters.");
      return;
    }
    const XLSX = await import("xlsx");
    const rows = visibleTickets.map((t) => ({
      "Ticket ID": t.ticketRef,
      "Source ERP": t.sourceAppName,
      Subject: t.subject,
      Status: statusLabel(t.status),
      Priority: t.priority,
      Category: categoryLabel(t.category),
      Reporter: t.reporterName,
      "Reporter Email": t.reporterEmail,
      "Assigned To": t.assignedTo?.name || "Unassigned",
      Created: format(new Date(t.createdAt), "yyyy-MM-dd HH:mm"),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Support Tickets");
    XLSX.writeFile(wb, `Flexicom_IT_Tickets_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast.success(`Exported ${visibleTickets.length} tickets`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const fd = new FormData();
      fd.set("subject", newSubject.trim());
      fd.set("description", newDesc.trim());
      fd.set("category", newCategory);
      fd.set("priority", newPriority);
      fd.set("sourceAppCode", newAppCode);
      if (newReporterName.trim()) fd.set("reporterName", newReporterName.trim());
      if (newReporterEmail.trim()) fd.set("reporterEmail", newReporterEmail.trim());
      if (newFile) fd.set("screenshot", newFile);

      const res = await fetch("/api/tickets", { method: "POST", body: fd });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Failed to create ticket.");

      toast.success(`Created ticket ${json.data.ticketRef}`);
      setNewOpen(false);
      setNewSubject("");
      setNewDesc("");
      setNewReporterName("");
      setNewReporterEmail("");
      setNewFile(null);
      await fetchTickets();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to raise ticket.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3.5">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">IT Support Ticket Queue</h1>
          <p className="text-xs text-slate-500">
            Track, assign, and reply via email across all connected ERP systems.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchTickets()}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Ticket
            </button>
          )}
        </div>
      </div>

      {/* Quick Status Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["ALL", `All (${data.counts.total})`],
            ["OPEN", `Open (${data.counts.open})`],
            ["IN_PROGRESS", `In Progress (${data.counts.inProgress})`],
            ["WAITING_ON_USER", `Waiting User (${data.counts.waitingOnUser})`],
            ["RESOLVED", `Resolved (${data.counts.resolved})`],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => {
              setStatus(val);
              void fetchTickets({ nextStatus: val });
            }}
            className={`h-8 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              status === val
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Filters Row */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
          <Filter className="h-3.5 w-3.5" /> Filters:
        </span>

        <select
          aria-label="Filter by source ERP"
          value={appFilter}
          onChange={(e) => {
            const v = e.target.value;
            setAppFilter(v);
            void fetchTickets({ nextApp: v });
          }}
          className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="ALL">All Connected ERPs</option>
          <option value="DIRECT">Support Portal Direct</option>
          {data.apps.map((a) => (
            <option key={a.code} value={a.code}>
              {a.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(e) => {
            const v = e.target.value;
            setPriority(v);
            void fetchTickets({ nextPriority: v });
          }}
          className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="ALL">All Priorities</option>
          <option value="URGENT">Urgent</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            const v = e.target.value;
            setCategory(v);
            void fetchTickets({ nextCategory: v });
          }}
          className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="ALL">All Categories</option>
          <option value="LOGIN_ACCESS">Login & Access</option>
          <option value="ERP_BUG">ERP Bug / Error</option>
          <option value="HARDWARE_BIOMETRIC">Hardware / Biometric</option>
          <option value="NETWORK_SYNC">Network & Sync</option>
          <option value="MASTER_DATA">Master Data</option>
          <option value="FEATURE_REQUEST">Enhancement</option>
          <option value="OTHER">General</option>
        </select>

        <select
          aria-label="Filter by assignee"
          value={assignee}
          onChange={(e) => {
            const v = e.target.value;
            setAssignee(v);
            void fetchTickets({ nextAssignee: v });
          }}
          className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="ALL">All Assignees</option>
          <option value="MINE">Assigned to Me</option>
          <option value="UNASSIGNED">Unassigned</option>
          {data.agents.map((ag) => (
            <option key={ag.id} value={ag.id}>
              {ag.name}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SUP-2026-..., subject, reporter, or ERP..."
            className="w-full h-9 pl-8 pr-8 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-slate-900"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {visibleTickets.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No support tickets match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pl-4 pr-3">Ticket</th>
                  <th className="py-2.5 px-3">Source ERP</th>
                  <th className="py-2.5 px-3">Subject & Requester</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Assignee</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pl-4 pr-3 whitespace-nowrap">
                      <Link href={`/tickets/${t.ticketRef}`} className="font-mono font-bold text-slate-900 hover:text-sky-700">
                        {t.ticketRef}
                      </Link>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {format(new Date(t.createdAt), "dd MMM, hh:mm a")}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                        {t.sourceAppName}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-0.5">{categoryLabel(t.category)}</div>
                    </td>

                    <td className="py-3 px-3 max-w-[340px]">
                      <Link href={`/tickets/${t.ticketRef}`} className="font-semibold text-slate-900 hover:text-sky-700 line-clamp-1">
                        {t.subject}
                      </Link>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <span className="truncate">{t.reporterName} ({t.reporterEmail})</span>
                        {t._count.comments > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-slate-500 shrink-0">
                            <MessageSquare className="h-3 w-3" /> {t._count.comments}
                          </span>
                        )}
                        {t._count.attachments > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-slate-500 shrink-0">
                            <Paperclip className="h-3 w-3" /> {t._count.attachments}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold ${priorityPillClass(t.priority)}`}>
                        {t.priority}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold ${statusPillClass(t.status)}`}>
                        {statusLabel(t.status)}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                      {t.assignedTo?.name || <span className="text-slate-400">Unassigned</span>}
                    </td>

                    <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                      <Link
                        href={`/tickets/${t.ticketRef}`}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Ticket Modal */}
      {newOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Raise Internal IT Ticket</h2>
              <button type="button" onClick={() => setNewOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Source System</label>
                  <select
                    value={newAppCode}
                    onChange={(e) => setNewAppCode(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="DIRECT">Support Portal Direct</option>
                    {data.apps.map((a) => (
                      <option key={a.code} value={a.code}>{a.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Requester Name (Optional)</label>
                  <input
                    value={newReporterName}
                    onChange={(e) => setNewReporterName(e.target.value)}
                    placeholder="Defaults to you"
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Requester Email (Optional)</label>
                  <input
                    type="email"
                    value={newReporterEmail}
                    onChange={(e) => setNewReporterEmail(e.target.value)}
                    placeholder="Defaults to your email"
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="ERP_BUG">ERP Bug / Error</option>
                  <option value="LOGIN_ACCESS">Login & Access</option>
                  <option value="HARDWARE_BIOMETRIC">Hardware / Biometric</option>
                  <option value="NETWORK_SYNC">Network & Sync</option>
                  <option value="MASTER_DATA">Master Data</option>
                  <option value="FEATURE_REQUEST">Enhancement</option>
                  <option value="OTHER">General</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject *</label>
                <input
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Brief summary of the issue"
                  className="w-full h-9 px-2.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description *</label>
                <textarea
                  required
                  rows={4}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Steps, screen route, or error details..."
                  className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Screenshot (Optional PNG/JPG/WebP, max 3MB)</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setNewFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNewOpen(false)}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Create Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
