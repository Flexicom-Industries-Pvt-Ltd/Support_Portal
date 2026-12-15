"use client";

import React, { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/icon-192x192.png"
            alt="Flexicom"
            className="h-8 w-8 rounded-lg border border-slate-200 p-1 bg-white"
          />
          <div>
            <div className="text-sm font-bold text-slate-900">Flexicom IT Support</div>
            <div className="text-[11px] text-slate-500">Ticket Status & Conversation</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <Headphones className="h-3.5 w-3.5 text-sky-600" />
          Self-Service Tracker
        </span>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-sky-600" />
            Loading ticket details...
          </div>
        ) : errorMsg || !ticket ? (
          <div className="bg-white border border-rose-200 rounded-xl p-8 text-center space-y-2">
            <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
            <h1 className="text-base font-semibold text-slate-900">Tracking Link Unavailable</h1>
            <p className="text-xs text-slate-600">{errorMsg}</p>
          </div>
        ) : (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                      {ticket.ticketRef}
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                      {ticket.sourceAppName}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${statusPillClass(ticket.status)}`}>
                      {statusLabel(ticket.status)}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${priorityPillClass(ticket.priority)}`}>
                      {ticket.priority}
                    </span>
                  </div>
                  <h1 className="text-lg font-bold text-slate-900 pt-1">{ticket.subject}</h1>
                </div>

                <div className="text-right text-xs text-slate-500 space-y-0.5">
                  <div>Assigned: <strong className="text-slate-800">{ticket.assignedToName}</strong></div>
                  <div>Category: <strong className="text-slate-800">{categoryLabel(ticket.category)}</strong></div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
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
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                        <span>{att.filename}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3 w-3" /> {ticket.reporterName} ({ticket.reporterEmail})
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Opened {format(new Date(ticket.createdAt), "dd MMM yyyy, hh:mm a")}
                </span>
                {ticket.resolvedAt && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <CheckCircle2 className="h-3 w-3" /> Resolved {format(new Date(ticket.resolvedAt), "dd MMM yyyy, hh:mm a")}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Conversation History ({ticket.comments.length})
              </h2>

              {ticket.comments.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No replies yet. Our IT support team will respond shortly.
                </p>
              ) : (
                <div className="space-y-3">
                  {ticket.comments.map((c) => {
                    const isIt = c.authorType === "IT_AGENT";
                    return (
                      <div
                        key={c.id}
                        className={`rounded-lg border p-3.5 ${
                          isIt ? "bg-sky-50/50 border-sky-200" : "bg-white border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">{c.authorName}</span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                isIt ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {isIt ? "IT Support" : "You"}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {format(new Date(c.createdAt), "dd MMM yyyy, hh:mm a")}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 whitespace-pre-wrap">{c.body}</p>
                        {c.attachments.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {c.attachments.map((att) => (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() =>
                                  setZoomImgUrl(`/api/attachments/${att.id}?t=${encodeURIComponent(token)}`)
                                }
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

              {ticket.status !== "CLOSED" && (
                <form onSubmit={handleReply} className="pt-3 border-t border-slate-200 space-y-2.5">
                  <label htmlFor="followup" className="block text-xs font-semibold text-slate-700">
                    Add Follow-Up Reply
                  </label>
                  <textarea
                    id="followup"
                    rows={3}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Write additional context or confirm if the issue is resolved..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sending || replyBody.trim().length < 2}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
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
          className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4"
          onClick={() => setZoomImgUrl(null)}
        >
          <button
            type="button"
            onClick={() => setZoomImgUrl(null)}
            className="absolute top-4 right-4 h-9 w-9 rounded-full bg-white text-slate-900 flex items-center justify-center"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={zoomImgUrl}
            alt="Ticket attachment"
            className="max-w-full max-h-[88vh] rounded-lg border border-slate-700 shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
