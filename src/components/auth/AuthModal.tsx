"use client";

import React, { useState } from "react";
import { Lock, Mail, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabase/client";

interface AuthModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const configured = isSupabaseBrowserConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY) are not configured."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        onSuccess();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          onSuccess();
        } else {
          setInfo(
            "Account created! Check your email inbox to confirm your address before signing in."
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-3xl border border-[#38BDF8]/25 bg-[#131C31] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#94A3B8]/15 pb-4">
          <div>
            <h3 className="flex items-center gap-2 text-xl font-extrabold text-[#F8FAFC]">
              <Lock className="h-5 w-5 text-[#38BDF8]" />
              {mode === "signin" ? "Sign In to Protection Vault" : "Create Protection Account"}
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Your receipts, deadlines, and email reminders are protected by Supabase Row Level Security.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {!configured && (
          <div className="mt-4 rounded-2xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3.5 text-xs text-[#FBBF24]">
            Supabase is not configured in this environment. Add{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable authentication and persistent storage.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#94A3B8]/60" />
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="pl-9"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Password
            </label>
            <Input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/15 p-3 text-xs text-[#FB7185]">
              {error}
            </div>
          )}

          {info && (
            <div className="rounded-xl border border-[#34D399]/40 bg-[#34D399]/15 p-3 text-xs text-[#34D399]">
              {info}
            </div>
          )}

          <Button
            type="submit"
            variant="coral"
            className="w-full"
            disabled={loading || !configured}
          >
            <Sparkles className="h-4 w-4" />
            {loading
              ? "Please wait..."
              : mode === "signin"
              ? "Sign In"
              : "Create Account"}
          </Button>
        </form>

        <div className="mt-4 text-center text-xs text-[#94A3B8]">
          {mode === "signin" ? (
            <>
              New to ReceiptRadar AI?{" "}
              <button
                type="button"
                className="font-semibold text-[#38BDF8] hover:underline"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setInfo(null);
                }}
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                className="font-semibold text-[#38BDF8] hover:underline"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setInfo(null);
                }}
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
