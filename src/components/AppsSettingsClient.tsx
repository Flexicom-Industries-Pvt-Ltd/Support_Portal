"use client";

import React, { useState } from "react";
import { Check, Copy, KeyRound, Pencil, Plus, RefreshCw, X } from "lucide-react";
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
          description: description.trim() || undefined,
          baseUrl: baseUrl.trim(),
          notifyEmail: notifyEmail.trim(),
        }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.error || "Failed to register ERP.");

      setRevealedKey({ code: j.data.app.code, key: j.data.rawApiKey });
      setModalOpen(false);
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#111111]">
            Connected ERPs
          </h1>
          <p className="text-[13px] text-[#787774] mt-0.5">
            Manage API keys and routing rules for each connected factory or business ERP.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-[#111111] hover:bg-[#2F3437] text-white text-xs font-medium cursor-pointer transition-all active:scale-[0.98]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Register ERP</span>
        </button>
      </div>

      {revealedKey && (
        <div className="bg-[#EDF3EC] border border-[#CFE2CD] rounded-xl p-4 space-y-2 animate-enter">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#346538]">
              One-Time API Key for {revealedKey.code} (set as `SUPPORT_PORTAL_API_KEY`)
            </span>
            <button type="button" onClick={() => setRevealedKey(null)} className="text-[#346538]">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 font-mono text-xs bg-white border border-[#CFE2CD] rounded-md px-3 py-2 text-[#111111]">
              {revealedKey.key}
            </code>
            <button
              type="button"
              onClick={() => void copyKey(revealedKey.key)}
              className="h-8 px-3 rounded-md bg-[#346538] hover:bg-[#274F2A] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#EAEAEA] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FBFBFA] border-b border-[#EAEAEA]">
              <tr className="text-left text-[10px] font-semibold uppercase tracking-[0.06em] text-[#787774]">
                <th className="py-3 pl-5 pr-3">Application</th>
                <th className="py-3 px-3">Code</th>
                <th className="py-3 px-3">Key Prefix</th>
                <th className="py-3 px-3">Tickets</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F1EE]">
              {apps.map((app) => (
                <tr key={app.id} className="hover:bg-[#F9F9F8] transition-colors">
                  <td className="py-3.5 pl-5 pr-3">
                    <div className="text-[13px] font-semibold text-[#111111]">{app.name}</div>
                    <div className="text-[11px] text-[#787774]">
                      {app.baseUrl || app.description || "No URL set"}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 font-mono font-semibold text-[#37352F]">{app.code}</td>
                  <td className="py-3.5 px-3 font-mono text-[#787774]">{app.apiKeyPrefix}...</td>
                  <td className="py-3.5 px-3 font-semibold text-[#111111] tabular-nums">{app.ticketCount}</td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                        app.isActive
                          ? "bg-[#EDF3EC] text-[#346538] border-[#CFE2CD]"
                          : "bg-[#F3F3F1] text-[#6E6E6A] border-[#E5E5E2]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          app.isActive ? "bg-[#2E7D32]" : "bg-[#8A8A85]"
                        }`}
                      />
                      {app.isActive ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(app)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-[11px] font-medium text-[#37352F] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRotate(app)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-[11px] font-medium text-[#37352F] cursor-pointer"
                      >
                        <KeyRound className="h-3 w-3" /> Rotate Key
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggle(app)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-[11px] font-medium text-[#37352F] cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAEAEA] rounded-xl w-full max-w-md p-6 space-y-4 animate-enter">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <h2 className="text-sm font-semibold text-[#111111]">
                {editingApp ? `Edit Connected ERP (${editingApp.code})` : "Register Connected ERP"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-[#787774]" />
              </button>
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
                <label className="block font-medium text-[#37352F] mb-1">App Code *</label>
                <input
                  required
                  disabled={Boolean(editingApp)}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="UNIT2_ERP"
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md font-mono uppercase disabled:bg-[#F7F6F3] disabled:text-[#787774]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#37352F] mb-1">Display Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Flexicom Unit-2 ERP"
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#37352F] mb-1">Description (Optional)</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Central Weaving & Plant ERP"
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#37352F] mb-1">Base URL (Optional)</label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://plexi-erp.vercel.app"
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#37352F] mb-1">Route Alert Email Override (Optional)</label>
                <input
                  type="email"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="Uses global IT Support Email if blank"
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#EAEAEA]">
                <button type="button" onClick={() => setModalOpen(false)} className="h-8 px-3 rounded-md border border-[#EAEAEA]">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="h-8 px-4 rounded-md bg-[#111111] text-white font-medium cursor-pointer">
                  {saving ? (editingApp ? "Saving..." : "Registering...") : editingApp ? "Save Changes" : "Create & Issue Key"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
