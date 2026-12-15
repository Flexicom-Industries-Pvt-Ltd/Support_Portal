"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Loader2, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import type { SmtpPublicSettings } from "@/services/mail.service";

const PRESETS = [
  { label: "Hostinger Mail (465 SSL)", host: "smtp.hostinger.com", port: 465, secure: true },
  { label: "Google Workspace / Gmail (587)", host: "smtp.gmail.com", port: 587, secure: false },
  { label: "Zoho Mail .in (465 SSL)", host: "smtp.zoho.in", port: 465, secure: true },
  { label: "Zoho Mail .com (465 SSL)", host: "smtp.zoho.com", port: 465, secure: true },
];

export function MailSettingsClient({ initial }: { initial: SmtpPublicSettings }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [host, setHost] = useState(initial.host);
  const [port, setPort] = useState(String(initial.port));
  const [secure, setSecure] = useState(initial.secure);
  const [user, setUser] = useState(initial.user);
  const [pass, setPass] = useState("");
  const [hasPassword, setHasPassword] = useState(initial.hasPassword);
  const [showPass, setShowPass] = useState(false);
  const [fromName, setFromName] = useState(initial.fromName);
  const [fromEmail, setFromEmail] = useState(initial.fromEmail);
  const [supportEmail, setSupportEmail] = useState(initial.supportEmail);
  const [supportPhone, setSupportPhone] = useState(initial.supportPhone);

  const [testTo, setTestTo] = useState(initial.supportEmail || "");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings/mail", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          host: host.trim(),
          port: Number.parseInt(port, 10) || 465,
          secure,
          user: user.trim(),
          pass: pass.trim() || undefined,
          fromName: fromName.trim(),
          fromEmail: fromEmail.trim(),
          supportEmail: supportEmail.trim(),
          supportPhone: supportPhone.trim(),
        }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.error || "Failed to save SMTP settings.");
      setHasPassword(j.data.hasPassword);
      setPass("");
      toast.success("Email & SMTP configuration saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!testTo.trim()) {
      toast.error("Enter a recipient email to send test mail.");
      return;
    }
    setTesting(true);
    try {
      const res = await fetch("/api/settings/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testTo.trim() }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.error || "SMTP test failed.");
      toast.success(`Test email sent to ${j.data.recipient}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "SMTP test failed.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
            <Mail className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">Email & SMTP Configuration</h1>
            <p className="text-xs text-slate-500">
              AES-256-GCM encrypted outgoing mail credentials powering IT ticket alerts and agent replies.
            </p>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>SMTP Enabled</span>
        </label>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 font-medium">Quick presets:</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setHost(p.host);
                setPort(String(p.port));
                setSecure(p.secure);
              }}
              className="h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">SMTP Host</label>
            <input
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="smtp.zoho.in"
              className="w-full h-9 px-3 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Port</label>
              <input
                type="number"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full h-9 px-3 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={secure}
                  onChange={(e) => setSecure(e.target.checked)}
                />
                SSL/TLS
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">SMTP Username (Email ID)</label>
            <input
              value={user}
              onChange={(e) => setUser(e.target.value)}
              placeholder="tech@plascom.in"
              className="w-full h-9 px-3 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              SMTP Password {hasPassword ? "(Saved — enter to replace)" : ""}
            </label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder={hasPassword ? "••••••••••••" : "Enter SMTP app password"}
                className="w-full h-9 pl-3 pr-9 border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">From Display Name</label>
            <input
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              placeholder="Flexicom IT Support"
              className="w-full h-9 px-3 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">From Email Address</label>
            <input
              type="email"
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
              placeholder="tech@plascom.in"
              className="w-full h-9 px-3 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Concerned IT Alert Recipient Email
            </label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              placeholder="it-support@flexicom.com"
              className="w-full h-9 px-3 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">IT Desk Phone / Intercom</label>
            <input
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              placeholder="+91 98XXX XXXXX"
              className="w-full h-9 px-3 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="Test recipient email..."
              className="h-9 px-3 border border-slate-200 rounded-lg w-56"
            />
            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTest()}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Send Test
            </button>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save Mail Settings
          </button>
        </div>
      </form>
    </div>
  );
}
