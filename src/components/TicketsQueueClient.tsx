"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  ChevronRight,
  Download,
  Inbox,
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
  getInitials,
  priorityDotClass,
  priorityPillClass,
  statusDotClass,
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
  initialSearch = "",
  canCreate,
}: {
  initialData: TicketsPayload;
  initialStatus?: string;
  initialPriority?: string;
  initialApp?: string;
  initialSearch?: string;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<TicketsPayload>(initialData);
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState(initialPriority);
  const [category, setCategory] = useState("ALL");
  const [appFilter, setAppFilter] = useState(initialApp);
  const [assignee, setAssignee] = useState("ALL");
  const [search, setSearch] = useState(initialSearch);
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

  const hasActiveFilter =
    status !== "ALL" ||
    priority !== "ALL" ||
    category !== "ALL" ||
    appFilter !== "ALL" ||
    assignee !== "ALL" ||
    search.trim().length > 0;

  const resetAllFilters = () => {
    setStatus("ALL");
    setPriority("ALL");
    setCategory("ALL");
    setAppFilter("ALL");
    setAssignee("ALL");
    setSearch("");
    void fetchTickets({
      nextStatus: "ALL",
      nextPriority: "ALL",
      nextCategory: "ALL",
      nextApp: "ALL",
      nextAssignee: "ALL",
    });
  };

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

  const tabs = [
    { val: "ALL", label: "All", count: data.counts.total },
    { val: "OPEN", label: "Open", count: data.counts.open },
    { val: "IN_PROGRESS", label: "In Progress", count: data.counts.inProgress },
    { val: "WAITING_ON_USER", label: "Waiting", count: data.counts.waitingOnUser },
    { val: "RESOLVED", label: "Resolved", count: data.counts.resolved },
  ] as const;

  return (
    <div className="space-y-4">
      {/* Clean Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#111111]">
            Tickets Queue
          </h1>
          <p className="text-[13px] text-[#787774] mt-0.5">
            Track incoming requests, assign owners, and reply cleanly via email.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            title="Export filtered tickets to Excel"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-xs font-medium text-[#37352F] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#787774]" />
            <span>Export</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchTickets()}
            title="Refresh queue"
            className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-[#37352F] transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-[#111111] hover:bg-[#2F3437] text-white text-xs font-medium transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Ticket</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Linear-style Ticket Surface */}
      <div className="bg-white border border-[#EAEAEA] rounded-xl overflow-hidden">
        {/* Segmented Tabs Header */}
        <div className="px-4 border-b border-[#EAEAEA] flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-1">
            {tabs.map((tab) => {
              const active = status === tab.val;
              return (
                <button
                  key={tab.val}
                  type="button"
                  onClick={() => {
                    setStatus(tab.val);
                    void fetchTickets({ nextStatus: tab.val });
                  }}
                  className={`relative py-3 px-3 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    active ? "text-[#111111] font-semibold" : "text-[#787774] hover:text-[#111111]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded tabular-nums ${
                      active ? "bg-[#111111] text-white" : "bg-[#F4F4F2] text-[#787774]"
                    }`}
                  >
                    {tab.count}
                  </span>
                  {active && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#111111] rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[11px] font-medium text-[#787774] hover:text-[#111111] whitespace-nowrap cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Integrated Filter Toolbar */}
        <div className="px-4 py-2.5 bg-[#FBFBFA] border-b border-[#EAEAEA] flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="h-3.5 w-3.5 text-[#9A9A95] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SUP-2026-..., subject, requester, or ERP..."
              className="w-full h-8 pl-8 pr-7 text-xs bg-white border border-[#EAEAEA] rounded-md text-[#111111] placeholder:text-[#9A9A95] focus:outline-none focus:border-[#111111]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9A9A95] hover:text-[#111111]"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by source ERP"
            value={appFilter}
            onChange={(e) => {
              const v = e.target.value;
              setAppFilter(v);
              void fetchTickets({ nextApp: v });
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#EAEAEA] rounded-md text-[#37352F] focus:outline-none focus:border-[#111111]"
          >
            <option value="ALL">All ERPs</option>
            <option value="DIRECT">Portal Direct</option>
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
            className="h-8 px-2.5 text-xs bg-white border border-[#EAEAEA] rounded-md text-[#37352F] focus:outline-none focus:border-[#111111]"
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
            className="h-8 px-2.5 text-xs bg-white border border-[#EAEAEA] rounded-md text-[#37352F] focus:outline-none focus:border-[#111111]"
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
            className="h-8 px-2.5 text-xs bg-white border border-[#EAEAEA] rounded-md text-[#37352F] focus:outline-none focus:border-[#111111]"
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
        </div>

        {/* Clickable Ticket Rows */}
        {visibleTickets.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-2">
            <Inbox className="h-7 w-7 text-[#C8C8C4] mx-auto" />
            <div className="text-sm font-medium text-[#37352F]">No matching tickets</div>
            <p className="text-xs text-[#787774]">
              {hasActiveFilter
                ? "Clear one or more filters to view other tickets."
                : "New tickets raised across Flexicom ERPs will appear here."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F1F1EE]">
            {visibleTickets.map((t) => (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                onClick={() => router.push(`/tickets/${t.ticketRef}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/tickets/${t.ticketRef}`);
                  }
                }}
                className="group px-4 sm:px-5 py-3.5 hover:bg-[#F9F9F8] transition-colors flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 cursor-pointer"
              >
                {/* Left Identity & Subject */}
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div
                    className="mt-1 h-7 w-7 rounded-md bg-[#F4F4F2] border border-[#EAEAEA] text-[10px] font-semibold text-[#37352F] flex items-center justify-center shrink-0"
                    title={t.reporterName}
                  >
                    {getInitials(t.reporterName)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#787774] shrink-0">
                        {t.ticketRef}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#111111] group-hover:text-[#000000] truncate">
                        {t.subject}
                      </span>
                      <span className="hidden md:inline-flex text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F4F4F2] text-[#5C5C58] border border-[#E6E6E2]">
                        {t.sourceAppName}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#787774] mt-1">
                      <span className="truncate">
                        {t.reporterName} ({t.reporterEmail})
                      </span>
                      <span>&middot;</span>
                      <span>{categoryLabel(t.category)}</span>
                      {t._count.comments > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#5C5C58]">
                          <MessageSquare className="h-3 w-3" /> {t._count.comments}
                        </span>
                      )}
                      {t._count.attachments > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#5C5C58]">
                          <Paperclip className="h-3 w-3" /> {t._count.attachments}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Metadata & Status */}
                <div className="flex items-center gap-2.5 shrink-0 ml-auto sm:ml-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium uppercase tracking-wider ${priorityPillClass(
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

                  <div className="hidden lg:block w-28 text-right truncate text-xs text-[#5C5C58]">
                    {t.assignedTo?.name || <span className="text-[#9A9A95]">Unassigned</span>}
                  </div>

                  <div
                    className="hidden sm:block w-24 text-right text-[11px] text-[#787774] tabular-nums"
                    title={format(new Date(t.createdAt), "dd MMM yyyy, hh:mm a")}
                  >
                    {formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })}
                  </div>

                  <ChevronRight className="h-4 w-4 text-[#C8C8C4] group-hover:text-[#111111] transition-colors shrink-0" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Ticket Modal */}
      {newOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAEAEA] rounded-xl w-full max-w-lg p-6 shadow-sm space-y-4 animate-enter">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111111]">Raise Support Ticket</h2>
                <p className="text-[11px] text-[#787774]">
                  Logs directly into the queue and notifies assigned IT recipients.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                className="h-7 w-7 rounded-md hover:bg-[#F4F4F2] flex items-center justify-center text-[#787774]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#37352F] mb-1">Source System</label>
                  <select
                    value={newAppCode}
                    onChange={(e) => setNewAppCode(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md bg-white focus:outline-none focus:border-[#111111]"
                  >
                    <option value="DIRECT">Support Portal Direct</option>
                    {data.apps.map((a) => (
                      <option key={a.code} value={a.code}>{a.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#37352F] mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md bg-white focus:outline-none focus:border-[#111111]"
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
                  <label className="block font-medium text-[#37352F] mb-1">Requester Name (Optional)</label>
                  <input
                    value={newReporterName}
                    onChange={(e) => setNewReporterName(e.target.value)}
                    placeholder="Defaults to your profile"
                    className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#37352F] mb-1">Requester Email (Optional)</label>
                  <input
                    type="email"
                    value={newReporterEmail}
                    onChange={(e) => setNewReporterEmail(e.target.value)}
                    placeholder="Defaults to your email"
                    className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#37352F] mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md bg-white focus:outline-none focus:border-[#111111]"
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
                <label className="block font-medium text-[#37352F] mb-1">Subject *</label>
                <input
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Concise summary of what happened"
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#37352F] mb-1">Description *</label>
                <textarea
                  required
                  rows={4}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Include screen URL, steps to reproduce, or error message..."
                  className="w-full px-2.5 py-2 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>

              <div>
                <label className="block font-medium text-[#37352F] mb-1">Screenshot (PNG/JPG/WebP, max 3 MB)</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setNewFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#787774]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#EAEAEA]">
                <button
                  type="button"
                  onClick={() => setNewOpen(false)}
                  className="h-8 px-3.5 rounded-md border border-[#EAEAEA] text-[#37352F] font-medium hover:bg-[#F7F6F3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="h-8 px-4 rounded-md bg-[#111111] hover:bg-[#2F3437] text-white font-medium inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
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
