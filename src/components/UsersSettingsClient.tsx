"use client";

import React, { useState } from "react";
import { format } from "date-fns";
import { Plus, Shield, X } from "lucide-react";
import { toast } from "sonner";
import { getInitials } from "@/components/TicketBadges";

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#111111]">
            IT Team & Roles
          </h1>
          <p className="text-[13px] text-[#787774] mt-0.5">
            Manage support engineers, IT administrators, and read-only observers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-[#111111] hover:bg-[#2F3437] text-white text-xs font-medium cursor-pointer transition-all active:scale-[0.98]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Team Member</span>
        </button>
      </div>

      <div className="bg-white border border-[#EAEAEA] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FBFBFA] border-b border-[#EAEAEA]">
              <tr className="text-left text-[10px] font-semibold uppercase tracking-[0.06em] text-[#787774]">
                <th className="py-3 pl-5 pr-3">Member</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Assigned</th>
                <th className="py-3 px-3">Last Login</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F1EE]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#F9F9F8] transition-colors">
                  <td className="py-3.5 pl-5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-md bg-[#F4F4F2] border border-[#EAEAEA] text-[10px] font-semibold text-[#37352F] flex items-center justify-center shrink-0">
                        {getInitials(u.name)}
                      </div>
                      <div>
                        <div className="text-[13px] font-semibold text-[#111111]">{u.name}</div>
                        <div className="text-[11px] text-[#787774]">
                          {u.email} {u.designation ? `• ${u.designation}` : ""}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F4F4F2] text-[#37352F] border border-[#E6E6E2] text-[11px] font-medium">
                      <Shield className="h-3 w-3" /> {u.role.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-[#111111] tabular-nums">{u.assignedCount}</td>
                  <td className="py-3.5 px-3 text-[#787774]">
                    {u.lastLoginAt ? format(new Date(u.lastLoginAt), "dd MMM, hh:mm a") : "Never"}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                        u.isActive
                          ? "bg-[#EDF3EC] text-[#346538] border-[#CFE2CD]"
                          : "bg-[#F3F3F1] text-[#6E6E6A] border-[#E5E5E2]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          u.isActive ? "bg-[#2E7D32]" : "bg-[#8A8A85]"
                        }`}
                      />
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleActive(u)}
                      className="h-7 px-2.5 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#F7F6F3] text-[11px] font-medium text-[#37352F] cursor-pointer"
                    >
                      {u.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAEAEA] rounded-xl w-full max-w-md p-6 space-y-4 animate-enter">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <h2 className="text-sm font-semibold text-[#111111]">Add Support Team Member</h2>
              <button type="button" onClick={() => setOpen(false)}>
                <X className="h-4 w-4 text-[#787774]" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#37352F] mb-1">Full Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#37352F] mb-1">Email *</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#37352F] mb-1">Password (min 8 chars) *</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#37352F] mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md bg-white focus:outline-none focus:border-[#111111]"
                  >
                    <option value="SUPPORT_AGENT">Support Agent</option>
                    <option value="IT_ADMIN">IT Admin</option>
                    <option value="VIEWER">Viewer (Read Only)</option>
                    {canCreateSuperadmin && <option value="SUPERADMIN">Super Admin</option>}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#37352F] mb-1">Designation</label>
                  <input
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="IT Engineer"
                    className="w-full h-9 px-2.5 border border-[#EAEAEA] rounded-md focus:outline-none focus:border-[#111111]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#EAEAEA]">
                <button type="button" onClick={() => setOpen(false)} className="h-8 px-3 rounded-md border border-[#EAEAEA]">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="h-8 px-4 rounded-md bg-[#111111] text-white font-medium cursor-pointer">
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
