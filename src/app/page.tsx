"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, Database, Lock, ShieldCheck } from "lucide-react";
import { HeroSection } from "@/components/hero/HeroSection";
import { ReceiptUploader } from "@/components/scanner/ReceiptUploader";
import { ExtractionReview } from "@/components/scanner/ExtractionReview";
import { PurchaseDashboard } from "@/components/dashboard/PurchaseDashboard";
import { ClaimGeneratorModal } from "@/components/claims/ClaimGeneratorModal";
import { AuthModal } from "@/components/auth/AuthModal";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { PurchaseRecord, ReceiptExtraction } from "@/lib/schemas";

export default function HomePage() {
  const scannerRef = useRef<HTMLElement>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [records, setRecords] = useState<PurchaseRecord[]>([]);
  const [isLoadingPurchases, setIsLoadingPurchases] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [pendingScan, setPendingScan] = useState<{
    extraction: ReceiptExtraction;
    file: File;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [activeClaimRecord, setActiveClaimRecord] =
    useState<PurchaseRecord | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const fetchPurchases = useCallback(async () => {
    setIsLoadingPurchases(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/purchases");
      if (res.status === 401) {
        setRecords([]);
        return;
      }
      if (res.status === 503) {
        setLoadError(
          "Persistent Supabase storage is not configured yet. Configure Supabase environment variables to save purchases across sessions."
        );
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load purchases.");
      }
      setRecords(Array.isArray(data.purchases) ? data.purchases : []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Could not load purchase vault."
      );
    } finally {
      setIsLoadingPurchases(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      const email = data.user?.email ?? null;
      setUserEmail(email);
      if (email) {
        fetchPurchases();
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email ?? null;
      setUserEmail(email);
      if (email) {
        fetchPurchases();
      } else {
        setRecords([]);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchPurchases]);

  const scrollToScanner = () => {
    scannerRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleConfirmAndSave = async ({
    extraction,
    category,
    file,
  }: {
    extraction: ReceiptExtraction;
    category: PurchaseRecord["category"];
    file: File;
  }) => {
    if (!userEmail) {
      setShowAuthModal(true);
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      const formData = new FormData();
      formData.append("payload", JSON.stringify({ extraction, category }));
      formData.append("file", file);

      const res = await fetch("/api/purchases", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to save purchase.");
      }
      setRecords((prev) => [data.purchase, ...prev]);
      setPendingScan(null);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save purchase."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveRecord = async (id: string) => {
    try {
      const res = await fetch(`/api/purchases/${id}`, { method: "DELETE" });
      if (res.ok) {
        setRecords((prev) => prev.filter((r) => r.id !== id));
      }
    } catch {
      // Ignore network errors on delete
    }
  };

  const handleSignOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUserEmail(null);
    setRecords([]);
  };

  return (
    <div className="mesh-bg min-h-screen flex-1">
      <HeroSection
        onScanClick={scrollToScanner}
        purchaseCount={records.length}
        userEmail={userEmail}
        onOpenAuth={() => setShowAuthModal(true)}
        onSignOut={handleSignOut}
      />

      <section
        id="scanner"
        ref={scannerRef}
        className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8"
      >
        {!pendingScan ? (
          <ReceiptUploader
            onScanComplete={({ extraction, file }) => {
              setSaveError(null);
              setPendingScan({ extraction, file });
            }}
          />
        ) : (
          <ExtractionReview
            initialExtraction={pendingScan.extraction}
            file={pendingScan.file}
            isSaving={isSaving}
            saveError={saveError}
            onConfirmAndSave={handleConfirmAndSave}
            onDiscard={() => {
              setPendingScan(null);
              setSaveError(null);
            }}
          />
        )}
      </section>

      <PurchaseDashboard
        records={records}
        isLoading={isLoadingPurchases}
        loadError={loadError}
        isAuthenticated={Boolean(userEmail)}
        onRemoveRecord={handleRemoveRecord}
        onOpenClaimModal={(record) => setActiveClaimRecord(record)}
        onScrollToScanner={scrollToScanner}
        onOpenAuth={() => setShowAuthModal(true)}
      />

      {/* Personal Purchase Protection Agent Architecture */}
      <section
        id="architecture"
        className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8"
      >
        <div className="glass-panel rounded-3xl p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#38BDF8]" />
            <h2 className="text-xl font-extrabold text-[#F8FAFC]">
              Personal Purchase Protection Agent — Security &amp; Automation
            </h2>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-[#94A3B8]">
            Built for production reliability with isolated user data, private
            document storage, and automated daily deadline monitoring.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#38BDF8]/20 bg-[#0B1120]/70 p-4">
              <Database className="h-5 w-5 text-[#38BDF8]" />
              <h3 className="mt-2.5 text-sm font-bold text-[#F8FAFC]">
                Supabase Postgres &amp; Private Storage
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                Confirmed purchases, warranties, return windows, and receipt
                files are stored persistently with Row Level Security (RLS).
              </p>
            </div>

            <div className="rounded-2xl border border-[#FB7185]/20 bg-[#0B1120]/70 p-4">
              <BellRing className="h-5 w-5 text-[#FB7185]" />
              <h3 className="mt-2.5 text-sm font-bold text-[#F8FAFC]">
                Daily Cron &amp; Resend Alerts
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                A secret-protected daily cron checks upcoming return and
                warranty deadlines, logs notifications, and emails you via Resend.
              </p>
            </div>

            <div className="rounded-2xl border border-[#34D399]/20 bg-[#0B1120]/70 p-4">
              <Lock className="h-5 w-5 text-[#34D399]" />
              <h3 className="mt-2.5 text-sm font-bold text-[#F8FAFC]">
                Server-Only Credentials
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                Gemini, Resend, and Supabase Service Role keys never leave the
                server. API errors and quotas are handled with bounded retries.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#94A3B8]/10 bg-[#0B1120]/80 py-6 text-center text-xs text-[#94A3B8]">
        ReceiptRadar AI — Personal Purchase Protection Agent.
      </footer>

      {activeClaimRecord && (
        <ClaimGeneratorModal
          record={activeClaimRecord}
          onClose={() => setActiveClaimRecord(null)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={() => {
            setShowAuthModal(false);
            fetchPurchases();
          }}
        />
      )}
    </div>
  );
}
