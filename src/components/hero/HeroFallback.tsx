"use client";

import React from "react";
import { CalendarCheck2, FileText, ShieldCheck, Sparkles } from "lucide-react";

export function HeroFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-3xl border border-[#94A3B8]/20 bg-gradient-to-br from-[#131C31] via-[#0B1120] to-[#131C31] p-6 shadow-2xl">
      <div className="absolute -top-12 -right-12 h-44 w-44 rounded-full bg-[#6366F1]/20 blur-3xl" />
      <div className="absolute -bottom-12 -left-12 h-44 w-44 rounded-full bg-[#38BDF8]/15 blur-3xl" />

      <div className="relative z-10 grid w-full max-w-sm gap-4">
        <div className="relative overflow-hidden rounded-2xl border border-[#38BDF8]/25 bg-[#0B1120]/90 p-4 shadow-lg">
          <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#6366F1] via-[#38BDF8] to-[#34D399]" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  AI Protection Agent
                </p>
                <p className="text-sm font-bold text-[#F8FAFC]">
                  Scanning Receipt &amp; Policy
                </p>
              </div>
            </div>
            <Sparkles className="h-5 w-5 text-[#6366F1]" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[#34D399]/25 bg-[#131C31]/90 p-3.5 shadow-sm">
            <CalendarCheck2 className="h-5 w-5 text-[#34D399]" />
            <p className="mt-2 text-xs font-medium text-[#94A3B8]">
              Daily Monitor
            </p>
            <p className="text-sm font-bold text-[#F8FAFC]">Email Reminders</p>
          </div>
          <div className="rounded-2xl border border-[#6366F1]/25 bg-[#131C31]/90 p-3.5 shadow-sm">
            <ShieldCheck className="h-5 w-5 text-[#6366F1]" />
            <p className="mt-2 text-xs font-medium text-[#94A3B8]">
              Warranty Vault
            </p>
            <p className="text-sm font-bold text-[#F8FAFC]">RLS Protected</p>
          </div>
        </div>
      </div>
    </div>
  );
}
