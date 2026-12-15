"use client";

import React, { useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ArrowDownRight, LogIn, LogOut, Radar, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroFallback } from "./HeroFallback";

const HeroScene3D = dynamic(() => import("./HeroScene3D"), {
  ssr: false,
  loading: () => <HeroFallback />,
});

function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

function subscribeToViewport(callback: () => void) {
  window.addEventListener("resize", callback);
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => {
    window.removeEventListener("resize", callback);
    mq.removeEventListener("change", callback);
  };
}

function getShouldUse3D(): boolean {
  const isDesktop = window.innerWidth >= 768;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  return isDesktop && !prefersReducedMotion && supportsWebGL();
}

export function HeroSection({
  onScanClick,
  purchaseCount,
  userEmail,
  onOpenAuth,
  onSignOut,
}: {
  onScanClick: () => void;
  purchaseCount: number;
  userEmail: string | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}) {
  const use3D = useSyncExternalStore(
    subscribeToViewport,
    getShouldUse3D,
    () => false
  );

  return (
    <section className="relative overflow-hidden pb-14 pt-6 md:pb-20 md:pt-10">
      {/* Top Navigation Bar */}
      <header className="mx-auto mb-10 flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#38BDF8] text-white shadow-lg shadow-[#6366F1]/25">
            <Radar className="h-6 w-6" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-[#F8FAFC]">
              ReceiptRadar{" "}
              <span className="bg-gradient-to-r from-[#6366F1] to-[#38BDF8] bg-clip-text text-transparent">
                AI
              </span>
            </span>
            <p className="text-[11px] font-medium text-[#94A3B8]">
              Personal Purchase Protection Agent
            </p>
          </div>
        </div>

        <nav className="hidden items-center gap-6 text-sm font-semibold text-[#94A3B8] md:flex">
          <a href="#scanner" className="transition hover:text-[#38BDF8]">
            Scan Receipt
          </a>
          <a href="#dashboard" className="transition hover:text-[#38BDF8]">
            Vault ({purchaseCount})
          </a>
          <a href="#architecture" className="transition hover:text-[#38BDF8]">
            Protection Agent
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          {userEmail ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-xl border border-[#34D399]/30 bg-[#34D399]/10 px-3 py-1.5 text-xs font-semibold text-[#34D399] sm:inline-flex">
                <UserCheck className="h-3.5 w-3.5" />
                {userEmail}
              </span>
              <Button variant="outline" size="sm" onClick={onSignOut}>
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={onOpenAuth}>
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Button>
          )}

          <Button variant="coral" size="sm" onClick={onScanClick}>
            <Sparkles className="h-4 w-4" />
            Scan My Receipt
          </Button>
        </div>
      </header>

      {/* Main Hero Grid */}
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/25 bg-[#131C31]/85 px-3.5 py-1.5 text-xs font-semibold text-[#38BDF8] shadow-sm">
            <ShieldCheck className="h-4 w-4 text-[#6366F1]" />
            Personal Purchase Protection Agent
          </div>

          <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-[#F8FAFC] sm:text-5xl lg:text-[3.35rem]">
            Your Receipts. Your Purchases.{" "}
            <span className="bg-gradient-to-r from-[#38BDF8] via-[#6366F1] to-[#34D399] bg-clip-text text-transparent">
              Always Protected.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
            Let your Personal Purchase Protection Agent extract receipt details,
            verify return &amp; warranty deadlines, monitor expirations daily,
            send email reminders, and draft claim messages automatically.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button variant="coral" size="lg" onClick={onScanClick}>
              Scan My Receipt
              <ArrowDownRight className="h-5 w-5" />
            </Button>
            <a
              href="#dashboard"
              className="inline-flex h-12 items-center rounded-2xl border border-[#94A3B8]/25 bg-[#131C31]/80 px-6 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#38BDF8]/45 hover:bg-[#1E293B]"
            >
              Open Protection Vault
            </a>
          </div>

          <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#38BDF8]/15 bg-[#131C31]/70 p-3">
              <p className="text-xs font-semibold text-[#38BDF8]">Persistent Vault</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Supabase Postgres &amp; private RLS storage.
              </p>
            </div>
            <div className="rounded-2xl border border-[#6366F1]/20 bg-[#131C31]/70 p-3">
              <p className="text-xs font-semibold text-[#818CF8]">Daily Monitor</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Automated Resend email alerts.
              </p>
            </div>
            <div className="rounded-2xl border border-[#34D399]/15 bg-[#131C31]/70 p-3">
              <p className="text-xs font-semibold text-[#34D399]">Zero Guesswork</p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Missing terms never fabricated.
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1 }}
          className="h-[360px] w-full sm:h-[420px] lg:col-span-6 lg:h-[470px]"
        >
          {use3D ? <HeroScene3D /> : <HeroFallback />}
        </motion.div>
      </div>
    </section>
  );
}
