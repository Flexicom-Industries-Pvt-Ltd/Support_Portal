"use client";

import React, { useState } from "react";
import { AppWindow, Check, Copy, KeyRound, Pencil, Plus, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";

export interface ConnectedAppItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  baseUrl: string | null;
  apiKeyPrefix: string;
  notifyEmail: string | null;
  isActive: boolean;
  ticketCount: number;
  createdAt: string;
}

export function AppsSettingsClient({ initialApps }: { initialApps: ConnectedAppItem[] }) {
  const [apps, setApps] = useState<ConnectedAppItem[]>(initialApps);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<ConnectedAppItem | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [revealedKey, setRevealedKey] = useState<{ code: string; key: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const openCreateModal = () => {
    setEditingApp(null);
    setCode("");
    setName("");
    setDescription("");
    setBaseUrl("");
    setNotifyEmail("");
    setModalOpen(true);
  };

  const openEditModal = (app: ConnectedAppItem) => {
    setEditingApp(app);
    setCode(app.code);
    setName(app.name);
    setDescription(app.description || "");
    setBaseUrl(app.baseUrl || "");
    setNotifyEmail(app.notifyEmail || "");
    setModalOpen(true);
  };

  const reload = async () => {
    const res = await fetch("/api/settings/apps", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setApps(j.data || []);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          baseUrl: baseUrl.trim(),
          notifyEmail: notifyEmail.trim(),
        }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.error || "Failed to register ERP.");

      setRevealedKey({ code: j.data.app.code, key: j.data.rawApiKey });
      setModalOpen(false);
      setCode("");
      setName("");
      setBaseUrl("");
      setNotifyEmail("");
      await reload();
      toast.success("Connected ERP registered — copy your API key now");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register app.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (app: ConnectedAppItem) => {
    const res = await fetch("/api/settings/apps", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: app.id, isActive: !app.isActive }),
    });
    if (res.ok) {
      await reload();
      toast.success(`${app.name} ${app.isActive ? "disabled" : "enabled"}`);
    }
  };

  const handleRotate = async (app: ConnectedAppItem) => {
    const res = await fetch("/api/settings/apps", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: app.id, rotateKey: true }),
    });
    const j = await res.json().catch(() => null);
    if (res.ok && j?.data?.rawApiKey) {
      setRevealedKey({ code: app.code, key: j.data.rawApiKey });
      await reload();
      toast.success(`Rotated API key for ${app.code}`);
    }
  };

  const copyKey = async (k: string) => {
    await navigator.clipboard.writeText(k);
    setCopied(true);
    toast.success("API Key copied");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
            <AppWindow className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">Connected ERP Applications</h1>
            <p className="text-xs text-slate-500">
              Issue API keys so Plexi-ERP and future ERPs submit tickets into this central queue.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Register ERP
        </button>
      </div>

      {revealedKey && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900">
              One-Time API Key for {revealedKey.code} (save into `.env` as `SUPPORT_PORTAL_API_KEY`)
            </span>
            <button type="button" onClick={() => setRevealedKey(null)} className="text-emerald-700">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 font-mono text-xs bg-white border border-emerald-200 rounded-lg px-3 py-2 text-slate-900">
              {revealedKey.key}
            </code>
            <button
              type="button"
              onClick={() => void copyKey(revealedKey.key)}
              className="h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pl-4 pr-3">Application</th>
              <th className="py-2.5 px-3">Code</th>
              <th className="py-2.5 px-3">Key Prefix</th>
              <th className="py-2.5 px-3">Tickets</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {apps.map((app) => (
              <tr key={app.id} className="hover:bg-slate-50/70">
                <td className="py-3 pl-4 pr-3">
                  <div className="font-semibold text-slate-900">{app.name}</div>
                  {app.baseUrl && <div className="text-[11px] text-slate-500">{app.baseUrl}</div>}
                </td>
                <td className="py-3 px-3 font-mono font-bold text-slate-700">{app.code}</td>
                <td className="py-3 px-3 font-mono text-slate-600">{app.apiKeyPrefix}...</td>
                <td className="py-3 px-3 font-semibold text-slate-800">{app.ticketCount}</td>
                <td className="py-3 px-3">
                  <span
                    className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      app.isActive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-100 text-slate-500 border-slate-200"
                    }`}
                  >
                    {app.isActive ? "Active" : "Disabled"}
                  </span>
                </td>
                <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(app)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRotate(app)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium cursor-pointer"
                    >
                      <KeyRound className="h-3 w-3" /> Rotate Key
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggle(app)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" /> {app.isActive ? "Disable" : "Enable"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">
                {editingApp ? `Edit Connected ERP (${editingApp.code})` : "Register Connected ERP"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                if (!editingApp) {
                  await handleCreate(e);
                  return;
                }
                e.preventDefault();
                setSaving(true);
                try {
                  const res = await fetch("/api/settings/apps", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      id: editingApp.id,
                      name: name.trim(),
                      description: description.trim(),
                      baseUrl: baseUrl.trim(),
                      notifyEmail: notifyEmail.trim(),
                    }),
                  });
                  const j = await res.json().catch(() => null);
                  if (!res.ok) throw new Error(j?.error || "Failed to update ERP.");
                  setModalOpen(false);
                  setEditingApp(null);
                  await reload();
                  toast.success("Connected ERP updated");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Update failed.");
                } finally {
                  setSaving(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">App Code *</label>
                <input
                  required
                  disabled={Boolean(editingApp)}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="UNIT2_ERP"
                  className="w-full h-9 px-2.5 border border-slate-200 rounded-lg font-mono uppercase disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Display Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Flexicom Unit-2 ERP"
                  className="w-full h-9 px-2.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description (Optional)</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Central Weaving & Plant ERP"
                  className="w-full h-9 px-2.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Base URL (Optional)</label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://plexi-erp.vercel.app"
                  className="w-full h-9 px-2.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Route Alert Email Override (Optional)</label>
                <input
                  type="email"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="Uses global IT Support Email if blank"
                  className="w-full h-9 px-2.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 px-3 rounded-lg border border-slate-200">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="h-9 px-4 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer">
                  {saving
                    ? editingApp
                      ? "Saving..."
                      : "Registering..."
                    : editingApp
                      ? "Save Changes"
                      : "Create & Issue Key"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
