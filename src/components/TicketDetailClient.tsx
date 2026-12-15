"use client";

import React, { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  Lock,
  Mail,
  Paperclip,
  Send,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  categoryLabel,
  priorityPillClass,
  statusLabel,
  statusPillClass,
} from "@/components/TicketBadges";

export interface TicketDetailData {
  id: string;
  ticketRef: string;
  sourceAppCode: string;
  sourceAppName: string;
  source: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  reporterName: string;
  reporterEmail: string;
  reporterRole: string | null;
  pageUrl: string | null;
  ipAddress: string | null;
  assignedToId: string | null;
  trackingUrl: string;
  firstRespondedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  attachments: Array<{ id: string; filename: string; mimeType: string; sizeBytes: number }>;
  comments: Array<{
    id: string;
    authorType: string;
    authorName: string;
    authorEmail: string;
    body: string;
    isInternal: boolean;
    emailedTo: string | null;
    emailDelivered: boolean;
    createdAt: string;
    attachments: Array<{ id: string; filename: string; mimeType: string; sizeBytes: number }>;
  }>;
}

export function TicketDetailClient({
  initialTicket,
  agents,
  canRespond,
}: {
  initialTicket: TicketDetailData;
  agents: Array<{ id: string; name: string; email: string; role: string }>;
  canRespond: boolean;
}) {
  const [ticket, setTicket] = useState<TicketDetailData>(initialTicket);
  const [replyMode, setReplyMode] = useState<"PUBLIC" | "INTERNAL">("PUBLIC");
  const [sendEmail, setSendEmail] = useState(true);
  const [nextStatus, setNextStatus] = useState<string>("");
  const [replyBody, setReplyBody] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [posting, setPosting] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const [copiedTrack, setCopiedTrack] = useState(false);

  const reloadDetail = async () => {
    const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.ticketRef)}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const json = await res.json();
    if (json?.data?.ticket) setTicket(json.data.ticket);
  };

  const handleMetaUpdate = async (patch: {
    status?: string;
    priority?: string;
    category?: string;
    assignedToId?: string | null;
  }) => {
    setUpdatingMeta(true);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.ticketRef)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Update failed.");
      await reloadDetail();
      toast.success("Ticket updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update ticket.");
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (replyBody.trim().length < 2) {
      toast.error("Write a reply message first.");
      return;
    }
    setPosting(true);
    try {
      const fd = new FormData();
      fd.set("body", replyBody.trim());
      fd.set("isInternal", replyMode === "INTERNAL" ? "true" : "false");
      fd.set("sendEmail", replyMode === "PUBLIC" && sendEmail ? "true" : "false");
      if (nextStatus) fd.set("nextStatus", nextStatus);
      if (replyFile) fd.set("attachment", replyFile);

      const res = await fetch(
        `/api/tickets/${encodeURIComponent(ticket.ticketRef)}/comments`,
        { method: "POST", body: fd }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Failed to send reply.");

      if (replyMode === "INTERNAL") {
        toast.success("Internal IT note added");
      } else if (json.data.emailDelivered) {
        toast.success(`Reply emailed cleanly to ${json.data.emailedTo}`);
      } else {
        toast.success("Reply saved to ticket timeline");
      }

      setReplyBody("");
      setReplyFile(null);
      setNextStatus("");
      await reloadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to post reply.");
    } finally {
      setPosting(false);
    }
  };

  const copyTrackingUrl = async () => {
    try {
      await navigator.clipboard.writeText(ticket.trackingUrl);
      setCopiedTrack(true);
      toast.success("Tracking link copied");
      setTimeout(() => setCopiedTrack(false), 1800);
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/tickets"
            className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-200">
                {ticket.ticketRef}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                {ticket.sourceAppName}
              </span>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${statusPillClass(ticket.status)}`}>
                {statusLabel(ticket.status)}
              </span>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${priorityPillClass(ticket.priority)}`}>
                {ticket.priority}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 mt-1 truncate">
              {ticket.subject}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={copyTrackingUrl}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
        >
          {copiedTrack ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copiedTrack ? "Copied Link" : "Copy User Tracking Link"}</span>
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Description, Attachments, Conversation & Email Reply */}
        <div className="lg:col-span-2 space-y-4">
          {/* Initial Ticket Body */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-800">
                {ticket.reporterName} &lt;{ticket.reporterEmail}&gt;
              </span>
              <span>{format(new Date(ticket.createdAt), "dd MMM yyyy, hh:mm a")}</span>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
              {ticket.description}
            </div>

            {ticket.attachments.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Attached Screenshot
                </div>
                <div className="flex flex-wrap gap-3">
                  {ticket.attachments.map((att) => {
                    const url = `/api/attachments/${att.id}`;
                    return (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => setZoomUrl(url)}
                        className="group relative rounded-lg border border-slate-200 overflow-hidden bg-slate-100 hover:border-sky-400 transition-colors cursor-pointer"
                      >
                        <img
                          src={url}
                          alt={att.filename}
                          className="h-28 w-44 object-cover"
                        />
                        <div className="px-2 py-1 bg-white border-t border-slate-200 text-[11px] text-slate-600 flex items-center gap-1 truncate">
                          <Paperclip className="h-3 w-3 shrink-0" />
                          <span className="truncate">{att.filename}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Conversation Timeline */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Activity & Email Thread ({ticket.comments.length})
            </div>

            {ticket.comments.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No replies or internal notes yet.
              </p>
            ) : (
              <div className="space-y-3">
                {ticket.comments.map((c) => {
                  const isIt = c.authorType === "IT_AGENT";
                  return (
                    <div
                      key={c.id}
                      className={`rounded-xl border p-4 ${
                        c.isInternal
                          ? "bg-amber-50/70 border-amber-200"
                          : isIt
                            ? "bg-sky-50/50 border-sky-200"
                            : "bg-white border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{c.authorName}</span>
                          {c.isInternal ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                              <Lock className="h-2.5 w-2.5" /> Internal IT Note
                            </span>
                          ) : isIt ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                              IT Reply
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              Requester
                            </span>
                          )}
                          {c.emailDelivered && c.emailedTo && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <Mail className="h-2.5 w-2.5" /> Emailed to {c.emailedTo}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {format(new Date(c.createdAt), "dd MMM yyyy, hh:mm a")}
                        </span>
                      </div>

                      <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {c.body}
                      </p>

                      {c.attachments.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {c.attachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => setZoomUrl(`/api/attachments/${att.id}`)}
                              className="inline-flex items-center gap-1 text-xs text-sky-700 hover:underline cursor-pointer"
                            >
                              <Paperclip className="h-3 w-3" /> {att.filename}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Reply Composer */}
            {canRespond && (
              <form onSubmit={handleSendReply} className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setReplyMode("PUBLIC")}
                      className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                        replyMode === "PUBLIC"
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Public Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyMode("INTERNAL")}
                      className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                        replyMode === "INTERNAL"
                          ? "bg-amber-100 text-amber-900"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Internal IT Note
                    </button>
                  </div>

                  {replyMode === "PUBLIC" && (
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sendEmail}
                        onChange={(e) => setSendEmail(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Send reply email to {ticket.reporterEmail}</span>
                    </label>
                  )}
                </div>

                <textarea
                  rows={4}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder={
                    replyMode === "PUBLIC"
                      ? `Write response to ${ticket.reporterName}...`
                      : "Private troubleshooting note (never visible or emailed to requester)..."
                  }
                  className={`w-full px-3 py-2.5 text-sm border rounded-xl focus:outline-none ${
                    replyMode === "INTERNAL"
                      ? "bg-amber-50/40 border-amber-200 focus:border-amber-500"
                      : "bg-white border-slate-200 focus:border-slate-900"
                  }`}
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Update status on send"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                    >
                      <option value="">Status: Auto / Keep ({statusLabel(ticket.status)})</option>
                      <option value="IN_PROGRESS">Set In Progress</option>
                      <option value="WAITING_ON_USER">Set Waiting on User</option>
                      <option value="RESOLVED">Mark Resolved</option>
                      <option value="CLOSED">Close Ticket</option>
                    </select>

                    <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-600 cursor-pointer">
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>{replyFile ? replyFile.name : "Attach Image"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={posting || replyBody.trim().length < 2}
                    className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-white text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                      replyMode === "INTERNAL"
                        ? "bg-amber-700 hover:bg-amber-800"
                        : "bg-slate-900 hover:bg-slate-800"
                    }`}
                  >
                    {posting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    <span>
                      {replyMode === "INTERNAL"
                        ? "Save Internal Note"
                        : sendEmail
                          ? "Send Reply & Email"
                          : "Save Public Reply"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right: Ticket Inspector */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Properties & Assignment
              </h2>
              {updatingMeta && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Status</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.status}
                  onChange={(e) => void handleMetaUpdate({ status: e.target.value })}
                  className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-800 disabled:bg-slate-100"
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="WAITING_ON_USER">Waiting on User</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">Priority</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.priority}
                  onChange={(e) => void handleMetaUpdate({ priority: e.target.value })}
                  className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-800 disabled:bg-slate-100"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">Category</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.category}
                  onChange={(e) => void handleMetaUpdate({ category: e.target.value })}
                  className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-800 disabled:bg-slate-100"
                >
                  <option value="LOGIN_ACCESS">Login & Access</option>
                  <option value="ERP_BUG">ERP Bug / Error</option>
                  <option value="HARDWARE_BIOMETRIC">Hardware / Biometric</option>
                  <option value="NETWORK_SYNC">Network & Sync</option>
                  <option value="MASTER_DATA">Master Data</option>
                  <option value="FEATURE_REQUEST">Enhancement</option>
                  <option value="OTHER">General</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 mb-1">Assigned To</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.assignedToId || ""}
                  onChange={(e) =>
                    void handleMetaUpdate({ assignedToId: e.target.value || null })
                  }
                  className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-800 disabled:bg-slate-100"
                >
                  <option value="">Unassigned</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role.replace(/_/g, " ")})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Reporter & Telemetry Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Requester & Diagnostics
            </h2>
            <dl className="space-y-2">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 inline-flex items-center gap-1"><User className="h-3 w-3" /> Reporter</dt>
                <dd className="font-semibold text-slate-900 text-right">{ticket.reporterName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="text-sky-700 font-medium text-right truncate">{ticket.reporterEmail}</dd>
              </div>
              {ticket.reporterRole && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">ERP Role</dt>
                  <dd className="font-medium text-slate-800 text-right">{ticket.reporterRole}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 inline-flex items-center gap-1"><Globe className="h-3 w-3" /> Source</dt>
                <dd className="font-medium text-slate-800 text-right">{ticket.sourceAppName}</dd>
              </div>
              {ticket.pageUrl && (
                <div>
                  <dt className="text-slate-500 mb-0.5">Screen / Route</dt>
                  <dd className="font-mono text-[11px] bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700 break-all">
                    {ticket.pageUrl}
                  </dd>
                </div>
              )}
              {ticket.ipAddress && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Client IP</dt>
                  <dd className="font-mono text-slate-700">{ticket.ipAddress}</dd>
                </div>
              )}
              {ticket.firstRespondedAt && (
                <div className="flex justify-between gap-2 pt-2 border-t border-slate-100">
                  <dt className="text-slate-500">First Reply</dt>
                  <dd className="text-slate-700">{format(new Date(ticket.firstRespondedAt), "dd MMM, hh:mm a")}</dd>
                </div>
              )}
              {ticket.resolvedAt && (
                <div className="flex justify-between gap-2">
                  <dt className="text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Resolved</dt>
                  <dd className="text-emerald-700 font-semibold">{format(new Date(ticket.resolvedAt), "dd MMM, hh:mm a")}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>

      {zoomUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4"
          onClick={() => setZoomUrl(null)}
        >
          <button
            type="button"
            onClick={() => setZoomUrl(null)}
            className="absolute top-4 right-4 h-9 w-9 rounded-full bg-white text-slate-900 flex items-center justify-center"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={zoomUrl}
            alt="Screenshot attachment"
            className="max-w-full max-h-[88vh] rounded-lg border border-slate-700 shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
