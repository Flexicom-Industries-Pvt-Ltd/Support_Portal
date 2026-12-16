"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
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
    <div className="min-h-screen flex bg-[#FBFBFA]">
      {/* Left Minimalist Brand Column */}
      <div className="hidden lg:flex w-[46%] flex-col justify-between bg-[#111111] p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-white p-1.5 flex items-center justify-center">
            <img src="/icon-192x192.png" alt="Flexicom Logo" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight">Flexicom Support</div>
            <div className="text-[11px] text-white/60">Multi-ERP Helpdesk</div>
          </div>
        </div>

        <div className="max-w-md space-y-4">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] leading-[1.15]">
            One quiet desk for every factory and office ERP.
          </h1>
          <p className="text-sm text-white/70 leading-relaxed">
            Review incoming issues with screenshots, track response SLAs, and send email replies directly to operators across every connected Flexicom system.
          </p>
        </div>

        <div className="flex items-center justify-between text-xs text-white/60">
          <span className="inline-flex items-center gap-1.5 text-white/85">
            <ShieldCheck className="h-4 w-4 text-[#74C67A]" />
            Audited Agent Sessions
          </span>
          <span>Flexicom Industries Pvt. Ltd.</span>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12">
        <div className="w-full max-w-[380px] space-y-6 animate-enter">
          <div className="flex lg:hidden items-center gap-2.5 justify-center">
            <img
              src="/icon-192x192.png"
              alt="Flexicom"
              className="h-8 w-8 rounded-md border border-[#EAEAEA] bg-white p-1"
            />
            <span className="text-base font-semibold text-[#111111]">Flexicom Support</span>
          </div>

          <div className="bg-white border border-[#EAEAEA] rounded-xl p-7 space-y-6">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                Sign in
              </h2>
              <p className="text-xs text-[#787774] mt-1">
                Enter your IT Helpdesk credentials to continue.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-xs font-medium text-[#37352F] mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#9A9A95] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@flexicom.com"
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#EAEAEA] rounded-md text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-medium text-[#37352F] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#9A9A95] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="password"
                    type={showPass ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 pl-9 pr-10 text-sm bg-white border border-[#EAEAEA] rounded-md text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9A9A95] hover:text-[#111111] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-md bg-[#111111] hover:bg-[#2F3437] text-white text-sm font-medium flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{loading ? "Signing in..." : "Continue"}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
