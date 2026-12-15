import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/server";
import { isResendConfigured, sendDeadlineReminderEmail } from "@/lib/resend";
import { logger } from "@/lib/logger";

function isAuthorizedCron(request: NextRequest): { ok: boolean; status: number; error?: string } {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return { ok: false, status: 503, error: "CRON_SECRET is not configured." };
  }
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader !== `Bearer ${secret}`) {
    return { ok: false, status: 401, error: "Unauthorized cron invocation." };
  }
  return { ok: true, status: 200 };
}

function addDaysIso(base: Date, days: number): string {
  const next = new Date(base.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

function diffDays(targetIso: string, todayIso: string): number {
  const t = Date.parse(`${targetIso}T00:00:00Z`);
  const r = Date.parse(`${todayIso}T00:00:00Z`);
  return Math.round((t - r) / (24 * 60 * 60 * 1000));
}

async function runDailyMonitor(request: NextRequest) {
  const start = Date.now();
  const auth = isAuthorizedCron(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role credentials are not configured." },
      { status: 503 }
    );
  }

  if (!isResendConfigured()) {
    return NextResponse.json(
      { error: "RESEND_API_KEY is not configured." },
      { status: 503 }
    );
  }

  const supabase = createSupabaseServiceClient();
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const returnHorizonIso = addDaysIso(now, 7);
  const warrantyHorizonIso = addDaysIso(now, 30);

  let checked = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  // 1. Query upcoming return deadlines (today .. +7 days)
  const { data: returnRows, error: returnErr } = await supabase
    .from("return_records")
    .select(
      "id, user_id, purchase_id, return_deadline_date, is_estimate, purchases(product_name, store_name)"
    )
    .gte("return_deadline_date", todayIso)
    .lte("return_deadline_date", returnHorizonIso);

  if (returnErr) {
    logger.error({
      event: "cron_query_returns_failed",
      route: "/api/cron/daily-monitor",
      error: returnErr.message,
    });
  }

  // 2. Query upcoming warranty deadlines (today .. +30 days)
  const { data: warrantyRows, error: warrantyErr } = await supabase
    .from("warranty_records")
    .select(
      "id, user_id, purchase_id, warranty_expiry_date, is_estimate, purchases(product_name, store_name)"
    )
    .gte("warranty_expiry_date", todayIso)
    .lte("warranty_expiry_date", warrantyHorizonIso);

  if (warrantyErr) {
    logger.error({
      event: "cron_query_warranties_failed",
      route: "/api/cron/daily-monitor",
      error: warrantyErr.message,
    });
  }

  interface Candidate {
    recordType: "return" | "warranty";
    recordId: string;
    userId: string;
    purchaseId: string;
    deadlineDate: string;
    isEstimate: boolean;
    productName: string;
    storeName: string;
    reminderWindow: string;
    daysRemaining: number;
  }

  const candidates: Candidate[] = [];

  for (const row of returnRows || []) {
    if (!row.return_deadline_date) continue;
    const daysRemaining = diffDays(row.return_deadline_date, todayIso);
    const reminderWindow = daysRemaining <= 1 ? "1_day" : "7_days";
    const purchase = Array.isArray(row.purchases) ? row.purchases[0] : row.purchases;
    candidates.push({
      recordType: "return",
      recordId: row.id,
      userId: row.user_id,
      purchaseId: row.purchase_id,
      deadlineDate: row.return_deadline_date,
      isEstimate: Boolean(row.is_estimate),
      productName: purchase?.product_name || "Purchased Item",
      storeName: purchase?.store_name || "Merchant",
      reminderWindow,
      daysRemaining,
    });
  }

  for (const row of warrantyRows || []) {
    if (!row.warranty_expiry_date) continue;
    const daysRemaining = diffDays(row.warranty_expiry_date, todayIso);
    const reminderWindow = daysRemaining <= 7 ? "7_days" : "30_days";
    const purchase = Array.isArray(row.purchases) ? row.purchases[0] : row.purchases;
    candidates.push({
      recordType: "warranty",
      recordId: row.id,
      userId: row.user_id,
      purchaseId: row.purchase_id,
      deadlineDate: row.warranty_expiry_date,
      isEstimate: Boolean(row.is_estimate),
      productName: purchase?.product_name || "Purchased Item",
      storeName: purchase?.store_name || "Merchant",
      reminderWindow,
      daysRemaining,
    });
  }

  const emailCache = new Map<string, string | null>();

  for (const item of candidates) {
    checked++;

    // Check notification_logs to prevent duplicates
    const { data: existingLog } = await supabase
      .from("notification_logs")
      .select("id")
      .eq("record_type", item.recordType)
      .eq("record_id", item.recordId)
      .eq("reminder_window", item.reminderWindow)
      .maybeSingle();

    if (existingLog) {
      skipped++;
      continue;
    }

    let userEmail = emailCache.get(item.userId);
    if (userEmail === undefined) {
      const { data: userRes } = await supabase.auth.admin.getUserById(item.userId);
      userEmail = userRes?.user?.email ?? null;
      emailCache.set(item.userId, userEmail);
    }

    if (!userEmail) {
      skipped++;
      continue;
    }

    try {
      const result = await sendDeadlineReminderEmail({
        to: userEmail,
        productName: item.productName,
        storeName: item.storeName,
        recordType: item.recordType,
        deadlineDate: item.deadlineDate,
        daysRemaining: item.daysRemaining,
        isEstimate: item.isEstimate,
      });

      await supabase.from("notification_logs").insert({
        user_id: item.userId,
        purchase_id: item.purchaseId,
        record_type: item.recordType,
        record_id: item.recordId,
        reminder_window: item.reminderWindow,
        recipient_email: userEmail,
        status: "sent",
        provider_message_id: result.id,
      });
      sent++;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Email send failed";
      await supabase.from("notification_logs").insert({
        user_id: item.userId,
        purchase_id: item.purchaseId,
        record_type: item.recordType,
        record_id: item.recordId,
        reminder_window: item.reminderWindow,
        recipient_email: userEmail,
        status: "failed",
        error_message: errorMessage,
      });
      failed++;
    }
  }

  logger.info({
    event: "daily_monitor_completed",
    route: "/api/cron/daily-monitor",
    durationMs: Date.now() - start,
    status: 200,
    details: { checked, sent, skipped, failed },
  });

  return NextResponse.json({
    ok: true,
    checked,
    sent,
    skipped,
    failed,
    runDate: todayIso,
  });
}

export async function GET(request: NextRequest) {
  return runDailyMonitor(request);
}

export async function POST(request: NextRequest) {
  return runDailyMonitor(request);
}
