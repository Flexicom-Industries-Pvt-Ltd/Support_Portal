"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AppWindow,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Search,
  Users,
  X,
} from "lucide-react";
import type { UserRole } from "@/generated/prisma";
import { getInitials } from "@/components/TicketBadges";

interface PortalUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  designation: string | null;
}

export function PortalShell({
  user,
  activeTicketCount = 0,
  children,
}: {
  user: PortalUser;
  activeTicketCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");

  const isAdmin = user.role === "SUPERADMIN" || user.role === "IT_ADMIN";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const coreLinks = [
    { href: "/", label: "Overview", icon: LayoutDashboard, exact: true, badge: null },
    {
      href: "/tickets",
      label: "Tickets Queue",
      icon: Inbox,
      exact: false,
      badge: activeTicketCount > 0 ? activeTicketCount : null,
    },
  ];

  const adminLinks = isAdmin
    ? [
        { href: "/settings/apps", label: "Connected ERPs", icon: AppWindow, exact: false },
        { href: "/settings/mail", label: "Email & SMTP", icon: Mail, exact: false },
        { href: "/settings/users", label: "IT Team & Roles", icon: Users, exact: false },
        { href: "/settings/logs", label: "Audit Logs", icon: Activity, exact: false },
      ]
    : [];

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) {
      router.push("/tickets");
      return;
    }
    router.push(`/tickets?q=${encodeURIComponent(q)}`);
    setMobileOpen(false);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#FFFFFF]">
      <div className="h-14 px-4 border-b border-[#EAEAEA] flex items-center gap-2.5 shrink-0">
        <div className="h-7 w-7 rounded-md bg-white border border-[#EAEAEA] flex items-center justify-center p-1 shrink-0">
          <img src="/icon-192x192.png" alt="Flexicom" className="h-full w-full object-contain" />
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold tracking-tight text-[#111111] truncate leading-tight">
            Flexicom Support
          </div>
          <div className="text-[10px] font-medium text-[#787774] truncate">
            Multi-ERP Helpdesk
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-6">
        <div>
          <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-[#9A9A95]">
            Workspace
          </div>
          <nav className="space-y-0.5">
            {coreLinks.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[13px] transition-colors ${
                    active
                      ? "bg-[#F4F4F2] text-[#111111] font-semibold"
                      : "text-[#5C5C58] font-medium hover:bg-[#F7F7F5] hover:text-[#111111]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#111111]" : "text-[#8A8A85]"}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== null && (
                    <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#E1F3FE] text-[#1F6C9F] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {adminLinks.length > 0 && (
          <div>
            <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-[#9A9A95]">
              Administration
            </div>
            <nav className="space-y-0.5">
              {adminLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] transition-colors ${
                      active
                        ? "bg-[#F4F4F2] text-[#111111] font-semibold"
                        : "text-[#5C5C58] font-medium hover:bg-[#F7F7F5] hover:text-[#111111]"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#111111]" : "text-[#8A8A85]"}`} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-[#EAEAEA] bg-[#FBFBFA]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-7 w-7 rounded-md bg-[#111111] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#111111] truncate">{user.name}</div>
              <div className="text-[10px] text-[#787774] truncate">{user.role.replace(/_/g, " ")}</div>
            </div>
          </div>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="h-7 w-7 rounded-md border border-[#EAEAEA] bg-white hover:bg-[#FDEBEC] hover:border-[#F9D0D2] hover:text-[#9F2F2D] text-[#787774] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FBFBFA]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 border-r border-[#EAEAEA] shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full border-r border-[#EAEAEA] z-10 bg-white">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2.5 top-3 h-8 w-8 rounded-md flex items-center justify-center text-[#787774] hover:bg-[#F4F4F2]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white/90 backdrop-blur-xs border-b border-[#EAEAEA] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden h-8 w-8 rounded-md border border-[#EAEAEA] bg-white flex items-center justify-center text-[#37352F]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form onSubmit={handleQuickSearch} className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-[#9A9A95] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Jump to ticket ID, requester, or issue..."
                className="w-full h-8 pl-8 pr-12 text-xs bg-[#F7F6F3] border border-[#EAEAEA] rounded-md text-[#111111] placeholder:text-[#9A9A95] focus:outline-none focus:bg-white focus:border-[#111111] transition-colors"
              />
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-[#787774] bg-white border border-[#EAEAEA] rounded absolute right-1.5 top-1/2 -translate-y-1/2">
                /
              </kbd>
            </form>
          </div>

          <div className="flex items-center gap-2.5 text-xs shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#787774]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2E7D32]" />
              Helpdesk Online
            </span>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-[1360px] w-full mx-auto animate-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
