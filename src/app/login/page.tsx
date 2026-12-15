"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Headphones, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || "Sign in failed.");
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-white">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex w-1/2 flex-col justify-between bg-slate-900 p-12 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(14,165,233,0.22),transparent_55%)]" />
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-sm">
            <img src="/icon-192x192.png" alt="Flexicom Logo" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight">Flexicom IT Support</div>
            <div className="text-xs text-slate-400">Central Multi-ERP Helpdesk</div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-sky-200 ring-1 ring-white/15">
            <Headphones className="h-3.5 w-3.5" />
            <span>Unified Service Desk</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight leading-snug">
            One central queue for every Flexicom ERP platform.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Triage plant & office tickets, inspect attached screenshots, send branded email replies, and track resolution SLAs cleanly across all connected ERPs.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-slate-200">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Audited Agent Sessions
          </span>
          <span>Flexicom Industries Pvt. Ltd.</span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 bg-slate-50/40">
        <div className="w-full max-w-[380px] space-y-6">
          <div className="flex lg:hidden items-center gap-2.5 justify-center">
            <img src="/icon-192x192.png" alt="Flexicom" className="h-9 w-9 rounded-lg border border-slate-200 bg-white p-1" />
            <span className="text-lg font-bold text-slate-900">Flexicom IT Support</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">Agent Sign In</h2>
              <p className="text-xs text-slate-500 mt-1">
                Sign in with your IT Support team credentials.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="it-support@flexicom.com"
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="password"
                    type={showPass ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 pl-9 pr-10 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{loading ? "Signing in..." : "Sign In"}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
