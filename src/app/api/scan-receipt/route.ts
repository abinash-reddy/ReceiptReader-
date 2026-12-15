import { NextRequest, NextResponse } from "next/server";
import { validateReceiptFile } from "@/lib/file-validation";
import {
  extractReceiptWithGemini,
  GeminiApiError,
  GeminiConfigError,
  GeminiInvalidResponseError,
  GeminiQuotaError,
} from "@/lib/gemini";
import { calculateDeadlines } from "@/lib/deadlines";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest) {
  const start = Date.now();
  try {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid multipart/form-data request." },
        { status: 400 }
      );
    }

    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No receipt file was provided." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateReceiptFile(
      { name: file.name, type: file.type, size: file.size },
      buffer
    );

    if (!validation.valid || !validation.mimeType) {
      logger.warn({
        event: "scan_receipt_invalid_file",
        route: "/api/scan-receipt",
        status: validation.status || 400,
        details: { fileName: file.name, mimeType: file.type, size: file.size },
      });
      return NextResponse.json(
        { error: validation.error || "Invalid file." },
        { status: validation.status || 400 }
      );
    }

    const extraction = await extractReceiptWithGemini(buffer, validation.mimeType);
    const deadlines = calculateDeadlines(extraction);

    logger.info({
      event: "scan_receipt_success",
      route: "/api/scan-receipt",
      durationMs: Date.now() - start,
      status: 200,
      details: { mimeType: validation.mimeType, size: file.size },
    });

    return NextResponse.json({
      extraction,
      deadlines,
    });
  } catch (err) {
    const durationMs = Date.now() - start;
    if (err instanceof GeminiQuotaError) {
      logger.warn({
        event: "scan_receipt_quota_exceeded",
        route: "/api/scan-receipt",
        durationMs,
        status: 429,
        error: err.message,
      });
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof GeminiConfigError) {
      logger.error({
        event: "scan_receipt_config_error",
        route: "/api/scan-receipt",
        durationMs,
        status: err.status,
        error: err.message,
      });
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof GeminiInvalidResponseError) {
      logger.warn({
        event: "scan_receipt_invalid_ai_response",
        route: "/api/scan-receipt",
        durationMs,
        status: 502,
        error: err.message,
      });
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    if (err instanceof GeminiApiError) {
      logger.error({
        event: "scan_receipt_api_error",
        route: "/api/scan-receipt",
        durationMs,
        status: err.status,
        error: err.message,
      });
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    logger.error({
      event: "scan_receipt_unexpected_error",
      route: "/api/scan-receipt",
      durationMs,
      status: 500,
      error: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
