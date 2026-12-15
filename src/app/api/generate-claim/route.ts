import { NextRequest, NextResponse } from "next/server";
import { GenerateClaimRequestSchema } from "@/lib/schemas";
import {
  GeminiApiError,
  GeminiConfigError,
  GeminiInvalidResponseError,
  GeminiQuotaError,
  generateClaimWithGemini,
} from "@/lib/gemini";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest) {
  const start = Date.now();
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const parsed = GenerateClaimRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid claim request payload.",
          details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
        },
        { status: 400 }
      );
    }

    const draft = await generateClaimWithGemini(parsed.data);

    logger.info({
      event: "generate_claim_success",
      route: "/api/generate-claim",
      durationMs: Date.now() - start,
      status: 200,
      details: { claimType: parsed.data.claimType },
    });

    return NextResponse.json({ draft });
  } catch (err) {
    const durationMs = Date.now() - start;
    if (err instanceof GeminiQuotaError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof GeminiConfigError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof GeminiInvalidResponseError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    if (err instanceof GeminiApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    logger.error({
      event: "generate_claim_unexpected_error",
      route: "/api/generate-claim",
      durationMs,
      status: 500,
      error: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
