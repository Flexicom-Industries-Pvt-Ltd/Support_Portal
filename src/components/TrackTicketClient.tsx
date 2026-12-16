"use client";

import React, { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Paperclip,
  Send,
  User,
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

interface TrackedTicket {
  ticketRef: string;
  sourceAppName: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  reporterName: string;
  reporterEmail: string;
  assignedToName: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  attachments: Array<{ id: string; filename: string; mimeType: string; sizeBytes: number }>;
  comments: Array<{
    id: string;
    authorType: string;
    authorName: string;
    body: string;
    createdAt: string;
    attachments: Array<{ id: string; filename: string }>;
  }>;
}

export function TrackTicketClient({
  ticketRef,
  token,
}: {
  ticketRef: string;
  token: string;
}) {
  const [ticket, setTicket] = useState<TrackedTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [zoomImgUrl, setZoomImgUrl] = useState<string | null>(null);

  const loadTicket = useCallback(async () => {
    if (!ticketRef || !token) {
      setErrorMsg("Missing ticket tracking token.");
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(
        `/api/track/${encodeURIComponent(ticketRef)}?t=${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Unable to load ticket.");
      setTicket(json.data);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid tracking link.");
    } finally {
      setLoading(false);
    }
  }, [ticketRef, token]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (replyBody.trim().length < 2) return;
    setSending(true);
    try {
      const res = await fetch(`/api/track/${encodeURIComponent(ticketRef)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, body: replyBody.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Failed to send reply.");
      toast.success("Follow-up sent to IT Support team");
      setReplyBody("");
      await loadTicket();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send reply.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFA] flex flex-col">
      <header className="h-14 bg-white border-b border-[#EAEAEA] px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/icon-192x192.png"
            alt="Flexicom"
            className="h-7 w-7 rounded-md border border-[#EAEAEA] p-1 bg-white"
          />
          <div>
            <div className="text-[13px] font-semibold text-[#111111]">Flexicom Support</div>
            <div className="text-[10px] text-[#787774]">Ticket Status Tracker</div>
          </div>
        </div>
        <span className="text-[11px] font-medium text-[#787774]">Live Ticket View</span>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-8 space-y-5 animate-enter">
        {loading ? (
          <div className="bg-white border border-[#EAEAEA] rounded-xl p-12 text-center text-xs text-[#787774]">
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-[#111111]" />
            Loading ticket details...
          </div>
        ) : errorMsg || !ticket ? (
          <div className="bg-white border border-[#F9D0D2] rounded-xl p-8 text-center space-y-2">
            <AlertCircle className="h-8 w-8 text-[#9F2F2D] mx-auto" />
            <h1 className="text-base font-semibold text-[#111111]">Tracking Link Unavailable</h1>
            <p className="text-xs text-[#787774]">{errorMsg}</p>
          </div>
        ) : (
          <>
            <div className="bg-white border border-[#EAEAEA] rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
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
                  <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#111111] pt-1">
                    {ticket.subject}
                  </h1>
                </div>

                <div className="text-right text-xs text-[#787774] space-y-0.5">
                  <div>
                    Assignee: <strong className="text-[#111111] font-medium">{ticket.assignedToName}</strong>
                  </div>
                  <div>
                    Category: <strong className="text-[#111111] font-medium">{categoryLabel(ticket.category)}</strong>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#FBFBFA] border border-[#EAEAEA] p-4 text-[13.5px] text-[#2F3437] whitespace-pre-wrap leading-relaxed">
                {ticket.description}
              </div>

              {ticket.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {ticket.attachments.map((att) => {
                    const imgSrc = `/api/attachments/${att.id}?t=${encodeURIComponent(token)}`;
                    return (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => setZoomImgUrl(imgSrc)}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-xs font-medium text-[#37352F] cursor-pointer"
                      >
                        <Paperclip className="h-3.5 w-3.5 text-[#787774]" />
                        <span>{att.filename}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[#F1F1EE] text-[11px] text-[#787774]">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3 w-3" /> {ticket.reporterName} ({ticket.reporterEmail})
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Opened {format(new Date(ticket.createdAt), "dd MMM yyyy, hh:mm a")}
                </span>
                {ticket.resolvedAt && (
                  <span className="inline-flex items-center gap-1 text-[#346538] font-medium">
                    <CheckCircle2 className="h-3 w-3" /> Resolved {format(new Date(ticket.resolvedAt), "dd MMM yyyy, hh:mm a")}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#EAEAEA] rounded-xl p-6 space-y-4">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#787774]">
                Conversation ({ticket.comments.length})
              </h2>

              {ticket.comments.length === 0 ? (
                <p className="text-xs text-[#9A9A95] py-4 text-center">
                  No replies yet. Our IT support team will respond shortly.
                </p>
              ) : (
                <div className="space-y-3">
                  {ticket.comments.map((c) => {
                    const isIt = c.authorType === "IT_AGENT";
                    return (
                      <div
                        key={c.id}
                        className={`rounded-lg border p-4 ${
                          isIt ? "bg-[#F7F9FB] border-[#EAEAEA]" : "bg-white border-[#EAEAEA]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded bg-[#F4F4F2] border border-[#EAEAEA] text-[10px] font-semibold text-[#37352F] flex items-center justify-center">
                              {getInitials(c.authorName)}
                            </div>
                            <span className="text-xs font-semibold text-[#111111]">{c.authorName}</span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                isIt ? "bg-[#E1F3FE] text-[#1F6C9F]" : "bg-[#F4F4F2] text-[#5C5C58]"
                              }`}
                            >
                              {isIt ? "IT Support" : "You"}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#787774]">
                            {format(new Date(c.createdAt), "dd MMM yyyy, hh:mm a")}
                          </span>
                        </div>
                        <p className="text-[13px] leading-[1.6] text-[#2F3437] whitespace-pre-wrap">{c.body}</p>
                        {c.attachments.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {c.attachments.map((att) => (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() =>
                                  setZoomImgUrl(`/api/attachments/${att.id}?t=${encodeURIComponent(token)}`)
                                }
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

              {ticket.status !== "CLOSED" && (
                <form onSubmit={handleReply} className="pt-4 border-t border-[#EAEAEA] space-y-2.5">
                  <label htmlFor="followup" className="block text-xs font-medium text-[#37352F]">
                    Add Follow-Up Reply
                  </label>
                  <textarea
                    id="followup"
                    rows={3}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Write additional context or confirm if the issue is resolved..."
                    className="w-full px-3.5 py-2.5 text-[13px] border border-[#EAEAEA] rounded-lg focus:outline-none focus:border-[#111111]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sending || replyBody.trim().length < 2}
                      className="inline-flex items-center gap-1.5 h-8 px-4 rounded-md bg-[#111111] hover:bg-[#2F3437] text-white text-xs font-medium disabled:opacity-45 cursor-pointer"
                    >
                      {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Send Reply to IT
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </main>

      {zoomImgUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setZoomImgUrl(null)}
        >
          <button
            type="button"
            onClick={() => setZoomImgUrl(null)}
            className="absolute top-4 right-4 h-9 w-9 rounded-full bg-white text-[#111111] flex items-center justify-center"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={zoomImgUrl}
            alt="Ticket attachment"
            className="max-w-full max-h-[88vh] rounded-lg border border-white/15"
          />
        </div>
      )}
    </div>
  );
}
