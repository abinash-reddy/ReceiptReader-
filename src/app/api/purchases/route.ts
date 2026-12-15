import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { ReceiptExtractionSchema, PurchaseRecord } from "@/lib/schemas";
import { calculateDeadlines } from "@/lib/deadlines";
import { validateReceiptFile } from "@/lib/file-validation";
import { logger } from "@/lib/logger";

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
}

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server.", purchases: [] },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data: rows, error } = await supabase
    .from("purchases")
    .select(
      `
      *,
      receipts(*),
      warranty_records(*),
      return_records(*)
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    logger.error({
      event: "fetch_purchases_failed",
      route: "/api/purchases",
      userId: user.id,
      error: error.message,
    });
    return NextResponse.json({ error: "Failed to load purchases." }, { status: 500 });
  }

  const purchases: PurchaseRecord[] = (rows || []).map((row) => {
    const warranty = Array.isArray(row.warranty_records)
      ? row.warranty_records[0]
      : row.warranty_records;
    const ret = Array.isArray(row.return_records)
      ? row.return_records[0]
      : row.return_records;
    const receipt = Array.isArray(row.receipts) ? row.receipts[0] : row.receipts;

    const extraction = ReceiptExtractionSchema.parse({
      storeName: row.store_name ?? null,
      productName: row.product_name ?? null,
      purchaseDate: row.purchase_date ?? null,
      purchasePrice: row.purchase_price !== null ? Number(row.purchase_price) : null,
      currency: row.currency ?? null,
      receiptNumber: row.receipt_number ?? null,
      orderId: row.order_id ?? null,
      paymentMethod: row.payment_method ?? null,
      returnPolicyText: ret?.return_policy_text ?? null,
      returnPeriodDays: ret?.return_period_days ?? null,
      returnStartRule: ret?.return_start_rule ?? null,
      warrantyDuration: warranty?.warranty_duration ?? null,
      warrantyDurationMonths:
        warranty?.warranty_duration_months !== null &&
        warranty?.warranty_duration_months !== undefined
          ? Number(warranty.warranty_duration_months)
          : null,
      warrantyStartRule: warranty?.warranty_start_rule ?? null,
      warrantyStartDate: warranty?.warranty_start_date ?? null,
      warrantyTerms: warranty?.warranty_terms ?? null,
      confidence: row.confidence ?? {},
      missingFields: row.missing_fields ?? [],
      extractionNotes: row.extraction_notes ?? null,
    });

    const deadlines = calculateDeadlines(extraction);

    return {
      id: row.id,
      createdAt: row.created_at,
      fileName: receipt?.file_name ?? "Manual Entry",
      fileType: receipt?.mime_type ?? "application/octet-stream",
      category: row.category ?? "other",
      extraction,
      deadlines,
    };
  });

  return NextResponse.json({ purchases });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const payloadRaw = formData.get("payload");
    const file = formData.get("file");

    if (typeof payloadRaw !== "string") {
      return NextResponse.json(
        { error: "Missing purchase payload." },
        { status: 400 }
      );
    }

    const parsedJson = JSON.parse(payloadRaw);
    const extraction = ReceiptExtractionSchema.parse(parsedJson.extraction);
    const category = ["electronics", "apparel", "home", "office", "other"].includes(
      parsedJson.category
    )
      ? parsedJson.category
      : "other";

    const deadlines = calculateDeadlines(extraction);

    // 1. Insert purchase
    const { data: purchaseRow, error: purchaseError } = await supabase
      .from("purchases")
      .insert({
        user_id: user.id,
        store_name: extraction.storeName,
        product_name: extraction.productName,
        category,
        purchase_date: extraction.purchaseDate,
        purchase_price: extraction.purchasePrice,
        currency: extraction.currency,
        receipt_number: extraction.receiptNumber,
        order_id: extraction.orderId,
        payment_method: extraction.paymentMethod,
        confidence: extraction.confidence,
        missing_fields: extraction.missingFields,
        extraction_notes: extraction.extractionNotes ?? null,
      })
      .select()
      .single();

    if (purchaseError || !purchaseRow) {
      logger.error({
        event: "insert_purchase_failed",
        route: "/api/purchases",
        userId: user.id,
        error: purchaseError?.message || "Unknown error",
      });
      return NextResponse.json(
        { error: "Failed to save purchase record." },
        { status: 500 }
      );
    }

    // 2. Insert return_records & warranty_records
    await supabase.from("return_records").insert({
      user_id: user.id,
      purchase_id: purchaseRow.id,
      return_policy_text: extraction.returnPolicyText,
      return_period_days: extraction.returnPeriodDays,
      return_start_rule: extraction.returnStartRule ?? null,
      return_deadline_date: deadlines.returnDeadline,
      is_estimate: deadlines.returnIsEstimate,
      status: deadlines.returnStatus,
      explanation: deadlines.returnExplanation,
    });

    await supabase.from("warranty_records").insert({
      user_id: user.id,
      purchase_id: purchaseRow.id,
      warranty_duration: extraction.warrantyDuration,
      warranty_duration_months: extraction.warrantyDurationMonths,
      warranty_start_rule: extraction.warrantyStartRule ?? null,
      warranty_start_date: extraction.warrantyStartDate,
      warranty_terms: extraction.warrantyTerms,
      warranty_expiry_date: deadlines.warrantyExpiry,
      is_estimate: deadlines.warrantyIsEstimate,
      status: deadlines.warrantyStatus,
      explanation: deadlines.warrantyExplanation,
    });

    // 3. Upload receipt file to private Supabase Storage if provided
    let storedFileName = "Receipt";
    let storedMimeType = "application/octet-stream";

    if (file instanceof File && file.size > 0) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const validation = validateReceiptFile(
        { name: file.name, type: file.type, size: file.size },
        buffer
      );
      if (!validation.valid || !validation.mimeType) {
        return NextResponse.json(
          { error: validation.error || "Invalid receipt file." },
          { status: validation.status || 400 }
        );
      }

      const safeName = sanitizeFileName(file.name);
      const storagePath = `${user.id}/${purchaseRow.id}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("receipts")
        .upload(storagePath, buffer, {
          contentType: validation.mimeType,
          upsert: false,
        });

      if (uploadError) {
        logger.warn({
          event: "receipt_storage_upload_failed",
          route: "/api/purchases",
          userId: user.id,
          error: uploadError.message,
        });
      } else {
        storedFileName = file.name;
        storedMimeType = validation.mimeType;
        await supabase.from("receipts").insert({
          user_id: user.id,
          purchase_id: purchaseRow.id,
          storage_path: storagePath,
          file_name: file.name,
          mime_type: validation.mimeType,
          file_size_bytes: file.size,
        });
      }
    }

    const record: PurchaseRecord = {
      id: purchaseRow.id,
      createdAt: purchaseRow.created_at,
      fileName: storedFileName,
      fileType: storedMimeType,
      category,
      extraction,
      deadlines,
    };

    return NextResponse.json({ purchase: record }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save purchase.";
    logger.error({
      event: "save_purchase_error",
      route: "/api/purchases",
      userId: user.id,
      error: message,
    });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
