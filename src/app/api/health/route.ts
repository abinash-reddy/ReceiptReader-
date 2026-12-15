import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { isResendConfigured } from "@/lib/resend";
import {
  createSupabaseServiceClient,
  isSupabaseServerConfigured,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/server";
import { logger } from "@/lib/logger";

export async function GET() {
  const start = Date.now();
  const checks: Record<string, { configured: boolean; status: string }> = {
    gemini: {
      configured: isGeminiConfigured(),
      status: isGeminiConfigured() ? "ok" : "missing_env",
    },
    supabaseAuth: {
      configured: isSupabaseServerConfigured(),
      status: isSupabaseServerConfigured() ? "ok" : "missing_env",
    },
    supabaseService: {
      configured: isSupabaseServiceConfigured(),
      status: isSupabaseServiceConfigured() ? "ok" : "missing_env",
    },
    resend: {
      configured: isResendConfigured(),
      status: isResendConfigured() ? "ok" : "missing_env",
    },
    cronSecret: {
      configured: Boolean(process.env.CRON_SECRET?.trim()),
      status: process.env.CRON_SECRET?.trim() ? "ok" : "missing_env",
    },
  };

  if (isSupabaseServiceConfigured()) {
    try {
      const supabase = createSupabaseServiceClient();
      const { error } = await supabase
        .from("purchases")
        .select("id", { count: "exact", head: true });
      checks.supabaseDatabase = {
        configured: true,
        status: error ? `error: ${error.message}` : "ok",
      };
    } catch (err) {
      checks.supabaseDatabase = {
        configured: true,
        status: err instanceof Error ? `error: ${err.message}` : "error",
      };
    }
  } else {
    checks.supabaseDatabase = { configured: false, status: "not_configured" };
  }

  const allOk = Object.values(checks).every((c) => c.status === "ok");
  const status = allOk ? "healthy" : "degraded";

  logger.info({
    event: "health_check",
    route: "/api/health",
    durationMs: Date.now() - start,
    status: allOk ? 200 : 200,
    details: { status },
  });

  return NextResponse.json({
    status,
    timestamp: new Date().toISOString(),
    checks,
  });
}
