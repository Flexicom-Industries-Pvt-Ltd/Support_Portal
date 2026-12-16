"use client";

import React, { useState } from "react";
import Link from "next/link";
import { format, formatDistanceToNow } from "date-fns";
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
  Play,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getInitials,
  priorityDotClass,
  priorityPillClass,
  statusDotClass,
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

const CANNED_REPLIES = [
  {
    label: "Investigating",
    text: "Hi, we have received your ticket and our IT team is checking this now. We will update you shortly.",
    status: "IN_PROGRESS",
  },
  {
    label: "Need Screenshot",
    text: "Hi, could you share a screenshot or exact steps showing the issue so we can reproduce and resolve it faster?",
    status: "WAITING_ON_USER",
  },
  {
    label: "Resolved",
    text: "Hi, this issue has been resolved and deployed. Please refresh your ERP screen and confirm if everything works smoothly.",
    status: "RESOLVED",
  },
];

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
        toast.success("Internal note saved");
      } else if (json.data.emailDelivered) {
        toast.success(`Reply emailed to ${json.data.emailedTo}`);
      } else {
        toast.success("Public reply saved");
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
    <div className="space-y-5">
      {/* Minimalist Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <Link
            href="/tickets"
            className="mt-0.5 h-8 w-8 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] flex items-center justify-center text-[#5C5C58] shrink-0 transition-colors"
            title="Back to queue"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-medium text-[#787774]">
                {ticket.ticketRef}
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F4F4F2] text-[#37352F] border border-[#E6E6E2]">
                {ticket.sourceAppName}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${statusPillClass(
                  ticket.status
                )}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusDotClass(ticket.status)}`} />
                {statusLabel(ticket.status)}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full border ${priorityPillClass(
                  ticket.priority
                )}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${priorityDotClass(ticket.priority)}`} />
                {ticket.priority}
              </span>
            </div>
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#111111] mt-1.5">
              {ticket.subject}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canRespond && ticket.status === "OPEN" && (
            <button
              type="button"
              disabled={updatingMeta}
              onClick={() => void handleMetaUpdate({ status: "IN_PROGRESS" })}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-xs font-medium text-[#111111] cursor-pointer"
            >
              <Play className="h-3 w-3 text-[#4338CA]" />
              <span>Start Working</span>
            </button>
          )}

          {canRespond && ticket.status !== "RESOLVED" && ticket.status !== "CLOSED" && (
            <button
              type="button"
              disabled={updatingMeta}
              onClick={() => void handleMetaUpdate({ status: "RESOLVED" })}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-[#EDF3EC] hover:bg-[#DFEBDD] border border-[#CFE2CD] text-xs font-semibold text-[#346538] cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Resolve</span>
            </button>
          )}

          {canRespond && (ticket.status === "RESOLVED" || ticket.status === "CLOSED") && (
            <button
              type="button"
              disabled={updatingMeta}
              onClick={() => void handleMetaUpdate({ status: "OPEN" })}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-xs font-medium text-[#37352F] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reopen</span>
            </button>
          )}

          <button
            type="button"
            onClick={copyTrackingUrl}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-xs font-medium text-[#37352F] cursor-pointer"
          >
            {copiedTrack ? (
              <Check className="h-3.5 w-3.5 text-[#346538]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#787774]" />
            )}
            <span>{copiedTrack ? "Copied" : "Tracking Link"}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Document Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left Conversation Document */}
        <div className="lg:col-span-2 space-y-4">
          {/* Initial Report */}
          <div className="bg-white border border-[#EAEAEA] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-md bg-[#111111] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {getInitials(ticket.reporterName)}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#111111]">{ticket.reporterName}</div>
                  <div className="text-[11px] text-[#787774]">{ticket.reporterEmail}</div>
                </div>
              </div>
              <span
                className="text-[11px] text-[#787774]"
                title={format(new Date(ticket.createdAt), "dd MMM yyyy, hh:mm a")}
              >
                {formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
              </span>
            </div>

            <div className="text-[13.5px] leading-[1.65] text-[#2F3437] whitespace-pre-wrap pt-1">
              {ticket.description}
            </div>

            {ticket.attachments.length > 0 && (
              <div className="pt-2 border-t border-[#F1F1EE] space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9A9A95]">
                  Attached Evidence
                </div>
                <div className="flex flex-wrap gap-3">
                  {ticket.attachments.map((att) => {
                    const url = `/api/attachments/${att.id}`;
                    return (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => setZoomUrl(url)}
                        className="group rounded-lg border border-[#EAEAEA] overflow-hidden bg-[#FBFBFA] hover:border-[#111111] transition-colors cursor-pointer"
                      >
                        <img src={url} alt={att.filename} className="h-28 w-44 object-cover" />
                        <div className="px-2.5 py-1.5 bg-white border-t border-[#EAEAEA] text-[11px] text-[#5C5C58] flex items-center gap-1.5 truncate">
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

          {/* Activity Thread */}
          <div className="bg-white border border-[#EAEAEA] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#787774]">
                Conversation & Notes ({ticket.comments.length})
              </h2>
            </div>

            {ticket.comments.length === 0 ? (
              <p className="text-xs text-[#9A9A95] py-4 text-center">
                No replies yet. Send a public reply below to email {ticket.reporterName}.
              </p>
            ) : (
              <div className="space-y-3">
                {ticket.comments.map((c) => {
                  const isIt = c.authorType === "IT_AGENT";
                  return (
                    <div
                      key={c.id}
                      className={`rounded-lg border p-4 ${
                        c.isInternal
                          ? "bg-[#FBF3DB]/60 border-[#F3E2B3]"
                          : isIt
                            ? "bg-[#F7F9FB] border-[#EAEAEA]"
                            : "bg-white border-[#EAEAEA]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="h-6 w-6 rounded bg-[#F4F4F2] border border-[#EAEAEA] text-[10px] font-semibold text-[#37352F] flex items-center justify-center">
                            {getInitials(c.authorName)}
                          </div>
                          <span className="text-xs font-semibold text-[#111111]">{c.authorName}</span>
                          {c.isInternal ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FBF3DB] text-[#956400] border border-[#F3E2B3]">
                              <Lock className="h-2.5 w-2.5" /> Internal Note
                            </span>
                          ) : isIt ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E1F3FE] text-[#1F6C9F]">
                              IT Reply
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4F4F2] text-[#5C5C58]">
                              Requester
                            </span>
                          )}
                          {c.emailDelivered && c.emailedTo && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#EDF3EC] text-[#346538]">
                              <Mail className="h-2.5 w-2.5" /> Emailed to {c.emailedTo}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[#787774]">
                          {format(new Date(c.createdAt), "dd MMM, hh:mm a")}
                        </span>
                      </div>

                      <p className="text-[13px] leading-[1.6] text-[#2F3437] whitespace-pre-wrap">
                        {c.body}
                      </p>

                      {c.attachments.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {c.attachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => setZoomUrl(`/api/attachments/${att.id}`)}
                              className="inline-flex items-center gap-1 text-xs text-[#1F6C9F] hover:underline cursor-pointer"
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
              <form onSubmit={handleSendReply} className="pt-4 border-t border-[#EAEAEA] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-md border border-[#EAEAEA] bg-[#F7F6F3] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setReplyMode("PUBLIC")}
                      className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                        replyMode === "PUBLIC"
                          ? "bg-white text-[#111111] font-semibold border border-[#EAEAEA]"
                          : "text-[#787774] hover:text-[#111111]"
                      }`}
                    >
                      Public Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyMode("INTERNAL")}
                      className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                        replyMode === "INTERNAL"
                          ? "bg-[#FBF3DB] text-[#956400] font-semibold border border-[#F3E2B3]"
                          : "text-[#787774] hover:text-[#111111]"
                      }`}
                    >
                      Internal IT Note
                    </button>
                  </div>

                  {replyMode === "PUBLIC" && (
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#5C5C58] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sendEmail}
                        onChange={(e) => setSendEmail(e.target.checked)}
                        className="rounded border-[#EAEAEA]"
                      />
                      <span>Email reply to {ticket.reporterEmail}</span>
                    </label>
                  )}
                </div>

                {/* Quick Canned Replies (Public mode) */}
                {replyMode === "PUBLIC" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#9A9A95] mr-1">
                      <Sparkles className="h-3 w-3" /> Quick fill:
                    </span>
                    {CANNED_REPLIES.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => {
                          setReplyBody(c.text);
                          setNextStatus(c.status);
                        }}
                        className="h-6 px-2.5 rounded-full border border-[#EAEAEA] bg-[#FBFBFA] hover:bg-[#F4F4F2] text-[11px] font-medium text-[#37352F] transition-colors cursor-pointer"
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  rows={4}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder={
                    replyMode === "PUBLIC"
                      ? `Write reply to ${ticket.reporterName}...`
                      : "Private engineering note (never visible or emailed to requester)..."
                  }
                  className={`w-full px-3.5 py-2.5 text-[13px] border rounded-lg focus:outline-none ${
                    replyMode === "INTERNAL"
                      ? "bg-[#FBF3DB]/40 border-[#F3E2B3] focus:border-[#956400]"
                      : "bg-white border-[#EAEAEA] focus:border-[#111111]"
                  }`}
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Update status on send"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="h-8 px-2.5 text-xs bg-white border border-[#EAEAEA] rounded-md text-[#37352F] focus:outline-none focus:border-[#111111]"
                    >
                      <option value="">Status: Auto ({statusLabel(ticket.status)})</option>
                      <option value="IN_PROGRESS">Set In Progress</option>
                      <option value="WAITING_ON_USER">Set Waiting on User</option>
                      <option value="RESOLVED">Mark Resolved</option>
                      <option value="CLOSED">Close Ticket</option>
                    </select>

                    <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-xs text-[#5C5C58] cursor-pointer">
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
                    className={`inline-flex items-center gap-1.5 h-8 px-4 rounded-md text-white text-xs font-medium transition-all active:scale-[0.98] disabled:opacity-45 cursor-pointer ${
                      replyMode === "INTERNAL"
                        ? "bg-[#956400] hover:bg-[#7A5200]"
                        : "bg-[#111111] hover:bg-[#2F3437]"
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

        {/* Right Inspector Sidebar */}
        <div className="space-y-4">
          <div className="bg-white border border-[#EAEAEA] rounded-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#787774]">
                Properties
              </h2>
              {updatingMeta && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#787774]" />}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#787774] mb-1">Status</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.status}
                  onChange={(e) => void handleMetaUpdate({ status: e.target.value })}
                  className="w-full h-9 px-2.5 bg-[#FBFBFA] border border-[#EAEAEA] rounded-md font-medium text-[#111111] focus:outline-none focus:border-[#111111] disabled:opacity-60"
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="WAITING_ON_USER">Waiting on User</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#787774] mb-1">Priority</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.priority}
                  onChange={(e) => void handleMetaUpdate({ priority: e.target.value })}
                  className="w-full h-9 px-2.5 bg-[#FBFBFA] border border-[#EAEAEA] rounded-md font-medium text-[#111111] focus:outline-none focus:border-[#111111] disabled:opacity-60"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#787774] mb-1">Category</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.category}
                  onChange={(e) => void handleMetaUpdate({ category: e.target.value })}
                  className="w-full h-9 px-2.5 bg-[#FBFBFA] border border-[#EAEAEA] rounded-md font-medium text-[#111111] focus:outline-none focus:border-[#111111] disabled:opacity-60"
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
                <label className="block font-medium text-[#787774] mb-1">Assignee</label>
                <select
                  disabled={!canRespond || updatingMeta}
                  value={ticket.assignedToId || ""}
                  onChange={(e) =>
                    void handleMetaUpdate({ assignedToId: e.target.value || null })
                  }
                  className="w-full h-9 px-2.5 bg-[#FBFBFA] border border-[#EAEAEA] rounded-md font-medium text-[#111111] focus:outline-none focus:border-[#111111] disabled:opacity-60"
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

          <div className="bg-white border border-[#EAEAEA] rounded-xl p-5 space-y-3 text-xs">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#787774]">
              Diagnostics
            </h2>
            <dl className="space-y-2.5">
              <div className="flex justify-between gap-2">
                <dt className="text-[#787774] inline-flex items-center gap-1"><User className="h-3 w-3" /> Reporter</dt>
                <dd className="font-medium text-[#111111] text-right">{ticket.reporterName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#787774]">Email</dt>
                <dd className="text-[#1F6C9F] font-medium text-right truncate">{ticket.reporterEmail}</dd>
              </div>
              {ticket.reporterRole && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#787774]">ERP Role</dt>
                  <dd className="font-medium text-[#37352F] text-right">{ticket.reporterRole}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-[#787774] inline-flex items-center gap-1"><Globe className="h-3 w-3" /> Source</dt>
                <dd className="font-medium text-[#37352F] text-right">{ticket.sourceAppName}</dd>
              </div>
              {ticket.pageUrl && (
                <div>
                  <dt className="text-[#787774] mb-1">Route</dt>
                  <dd className="font-mono text-[11px] bg-[#F7F6F3] border border-[#EAEAEA] rounded px-2 py-1 text-[#37352F] break-all">
                    {ticket.pageUrl}
                  </dd>
                </div>
              )}
              {ticket.ipAddress && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#787774]">Client IP</dt>
                  <dd className="font-mono text-[#5C5C58]">{ticket.ipAddress}</dd>
                </div>
              )}
              {ticket.firstRespondedAt && (
                <div className="flex justify-between gap-2 pt-2.5 border-t border-[#F1F1EE]">
                  <dt className="text-[#787774]">First Reply</dt>
                  <dd className="text-[#37352F]">{format(new Date(ticket.firstRespondedAt), "dd MMM, hh:mm a")}</dd>
                </div>
              )}
              {ticket.resolvedAt && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#346538] inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Resolved</dt>
                  <dd className="text-[#346538] font-medium">{format(new Date(ticket.resolvedAt), "dd MMM, hh:mm a")}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>

      {zoomUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setZoomUrl(null)}
        >
          <button
            type="button"
            onClick={() => setZoomUrl(null)}
            className="absolute top-4 right-4 h-9 w-9 rounded-full bg-white text-[#111111] flex items-center justify-center"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={zoomUrl}
            alt="Screenshot attachment"
            className="max-w-full max-h-[88vh] rounded-lg border border-white/15"
          />
        </div>
      )}
    </div>
  );
}
