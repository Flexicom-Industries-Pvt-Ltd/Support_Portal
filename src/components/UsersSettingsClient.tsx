"use client";

import React, { useState } from "react";
import { format } from "date-fns";
import { Plus, Shield, Users, X } from "lucide-react";
import { toast } from "sonner";

export interface TeamMemberItem {
  id: string;
  name: string;
  email: string;
  role: string;
  designation: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  assignedCount: number;
}

export function UsersSettingsClient({
  initialUsers,
  canCreateSuperadmin,
}: {
  initialUsers: TeamMemberItem[];
  canCreateSuperadmin: boolean;
}) {
  const [users, setUsers] = useState<TeamMemberItem[]>(initialUsers);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("SUPPORT_AGENT");
  const [designation, setDesignation] = useState("");
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch("/api/settings/users", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setUsers(
        (j.data || []).map((u: any) => ({
          ...u,
          assignedCount: u._count?.assignedTickets || 0,
        }))
      );
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          designation: designation.trim() || undefined,
        }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.error || "Failed to add team member.");
      toast.success("IT team member created");
      setOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setDesignation("");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create user.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: TeamMemberItem) => {
    const res = await fetch("/api/settings/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error(j?.error || "Failed to update user.");
      return;
    }
    toast.success(`${u.name} ${u.isActive ? "deactivated" : "activated"}`);
    await reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">IT Support Team & Roles</h1>
            <p className="text-xs text-slate-500">
              Manage support engineers, IT administrators, and read-only observers.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Team Member
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pl-4 pr-3">Name & Email</th>
              <th className="py-2.5 px-3">Role</th>
              <th className="py-2.5 px-3">Assigned</th>
              <th className="py-2.5 px-3">Last Login</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 pl-3 pr-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70">
                <td className="py-3 pl-4 pr-3">
                  <div className="font-semibold text-slate-900">{u.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {u.email} {u.designation ? `• ${u.designation}` : ""}
                  </div>
                </td>
                <td className="py-3 px-3">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                    <Shield className="h-3 w-3" /> {u.role.replace(/_/g, " ")}
                  </span>
                </td>
                <td className="py-3 px-3 font-semibold text-slate-800">{u.assignedCount}</td>
                <td className="py-3 px-3 text-slate-500">
                  {u.lastLoginAt ? format(new Date(u.lastLoginAt), "dd MMM, hh:mm a") : "Never"}
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      u.isActive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-100 text-slate-500 border-slate-200"
                    }`}
                  >
                    {u.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="py-3 pl-3 pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => void toggleActive(u)}
                    className="h-7 px-2.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium cursor-pointer"
                  >
                    {u.isActive ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Add Support Team Member</h2>
              <button type="button" onClick={() => setOpen(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 px-2.5 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email *</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-9 px-2.5 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password (min 8 chars) *</label>
                <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-9 px-2.5 border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role</label>
                  <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white">
                    <option value="SUPPORT_AGENT">Support Agent</option>
                    <option value="IT_ADMIN">IT Admin</option>
                    <option value="VIEWER">Viewer (Read Only)</option>
                    {canCreateSuperadmin && <option value="SUPERADMIN">Super Admin</option>}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                  <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="IT Engineer" className="w-full h-9 px-2.5 border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-lg border border-slate-200">Cancel</button>
                <button type="submit" disabled={saving} className="h-9 px-4 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer">
                  {saving ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
