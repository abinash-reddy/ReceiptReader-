import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { validateReceiptFile } from "@/lib/file-validation";
import { calculateDeadlines } from "@/lib/deadlines";
import {
  classifyGeminiError,
  GeminiApiError,
  GeminiConfigError,
  GeminiInvalidResponseError,
  GeminiQuotaError,
  parseAndValidateExtractionJson,
} from "@/lib/gemini";
import { MAX_FILE_SIZE_BYTES, ReceiptExtractionSchema } from "@/lib/schemas";

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("ReceiptRadar AI — Core & Edge Case Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("1. Clear receipt image: validates PNG and calculates return & warranty deadlines", () => {
    const fileCheck = validateReceiptFile(
      { name: "bestbuy-receipt.png", type: "image/png", size: 250_000 },
      PNG_HEADER
    );
    expect(fileCheck.valid).toBe(true);

    const extraction = parseAndValidateExtractionJson(
      JSON.stringify({
        storeName: "TechMart",
        productName: "Noise-Canceling Headphones",
        purchaseDate: "2026-12-01",
        purchasePrice: 299.99,
        currency: "USD",
        receiptNumber: "TM-99210",
        orderId: null,
        paymentMethod: "Visa **** 4242",
        returnPolicyText: "30-day return from purchase date with receipt",
        returnPeriodDays: 30,
        returnStartRule: "purchase_date",
        warrantyDuration: "1 Year Manufacturer Warranty",
        warrantyDurationMonths: 12,
        warrantyStartRule: "purchase_date",
        warrantyStartDate: null,
        warrantyTerms: "Covers manufacturing defects only",
        confidence: { storeName: 0.99, purchaseDate: 0.98 },
        missingFields: [],
      })
    );

    const refDate = new Date("2026-12-15T00:00:00Z");
    const deadlines = calculateDeadlines(extraction, refDate);

    expect(deadlines.returnDeadline).toBe("2026-12-31");
    expect(deadlines.returnStatus).toBe("Active");
    expect(deadlines.warrantyExpiry).toBe("2027-12-01");
    expect(deadlines.warrantyStatus).toBe("Active");
  });

  it("2. Blurry receipt: preserves null for illegible fields without fabrication", () => {
    const extraction = parseAndValidateExtractionJson(
      JSON.stringify({
        storeName: "Corner Electronics",
        productName: null,
        purchaseDate: null,
        purchasePrice: 49.5,
        currency: "USD",
        receiptNumber: null,
        returnPolicyText: null,
        warrantyDuration: null,
        warrantyTerms: null,
        confidence: { storeName: 0.65, productName: 0.1 },
        missingFields: ["productName", "purchaseDate", "returnPolicyText"],
        extractionNotes: "Receipt image is blurry near item lines and date.",
      })
    );

    expect(extraction.productName).toBeNull();
    expect(extraction.purchaseDate).toBeNull();
    expect(extraction.missingFields).toContain("purchaseDate");
    expect(extraction.extractionNotes).toContain("blurry");
  });

  it("3. Missing purchase date: does not fabricate deadlines", () => {
    const extraction = ReceiptExtractionSchema.parse({
      storeName: "AudioHub",
      productName: "USB-C Mic",
      purchaseDate: null,
      returnPolicyText: "14 days from purchase date",
      returnPeriodDays: 14,
      returnStartRule: "purchase_date",
      warrantyDuration: "6 months",
      warrantyDurationMonths: 6,
      warrantyStartRule: "purchase_date",
    });

    const deadlines = calculateDeadlines(extraction);
    expect(deadlines.returnDeadline).toBeNull();
    expect(deadlines.returnStatus).toBe("Information Missing");
    expect(deadlines.warrantyExpiry).toBeNull();
    expect(deadlines.warrantyStatus).toBe("Information Missing");
    expect(deadlines.overallStatus).toBe("Information Missing");
  });

  it("4. Missing warranty information: does not assume statutory warranty", () => {
    const extraction = ReceiptExtractionSchema.parse({
      storeName: "Metro Goods",
      productName: "Desk Lamp",
      purchaseDate: "2026-12-10",
      returnPolicyText: "30 days from purchase date",
      returnPeriodDays: 30,
      returnStartRule: "purchase_date",
      warrantyDuration: null,
      warrantyTerms: null,
    });

    const deadlines = calculateDeadlines(
      extraction,
      new Date("2026-12-15T00:00:00Z")
    );
    expect(deadlines.returnDeadline).toBe("2027-01-09");
    expect(deadlines.warrantyExpiry).toBeNull();
    expect(deadlines.warrantyStatus).toBe("Information Missing");
  });

  it("5. Receipt with no return policy: does not assume a return period", () => {
    const extraction = ReceiptExtractionSchema.parse({
      storeName: "Local Hardware",
      productName: "Power Drill",
      purchaseDate: "2026-12-10",
      returnPolicyText: null,
      warrantyDuration: "2 Years",
      warrantyDurationMonths: 24,
      warrantyStartRule: "unknown",
    });

    const deadlines = calculateDeadlines(
      extraction,
      new Date("2026-12-15T00:00:00Z")
    );
    expect(deadlines.returnDeadline).toBeNull();
    expect(deadlines.returnStatus).toBe("Information Missing");
    // Also verifies rule 3: do not assume warranty starts on purchase date if rule is unknown
    expect(deadlines.warrantyExpiry).toBeNull();
    expect(deadlines.warrantyStatus).toBe("Information Missing");
  });

  it("6. Invalid file type: rejects unsupported MIME types and spoofed magic bytes", () => {
    const exeCheck = validateReceiptFile({
      name: "malware.exe",
      type: "application/x-msdownload",
      size: 1024,
    });
    expect(exeCheck.valid).toBe(false);
    expect(exeCheck.status).toBe(415);

    const spoofedPng = validateReceiptFile(
      { name: "fake.png", type: "image/png", size: 100 },
      Buffer.from("not-a-real-png")
    );
    expect(spoofedPng.valid).toBe(false);
    expect(spoofedPng.status).toBe(415);
  });

  it("7. Oversized file: rejects files larger than 5 MB", () => {
    const oversized = validateReceiptFile({
      name: "huge-scan.pdf",
      type: "application/pdf",
      size: MAX_FILE_SIZE_BYTES + 1,
    });
    expect(oversized.valid).toBe(false);
    expect(oversized.status).toBe(413);
  });

  it("8. Invalid AI response: throws GeminiInvalidResponseError on malformed JSON", () => {
    expect(() => parseAndValidateExtractionJson("not valid json {")).toThrow(
      GeminiInvalidResponseError
    );
    expect(() => parseAndValidateExtractionJson("[1, 2, 3]")).toThrow(
      GeminiInvalidResponseError
    );
  });

  it("9. Gemini API failure: /api/scan-receipt returns 503 when GEMINI_API_KEY is missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const { POST } = await import("@/app/api/scan-receipt/route");

    const formData = new FormData();
    const validPngBlob = new Blob([PNG_HEADER], { type: "image/png" });
    formData.append("file", validPngBlob, "receipt.png");

    const req = new NextRequest("http://localhost:3000/api/scan-receipt", {
      method: "POST",
      body: formData,
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.error).toContain("GEMINI_API_KEY");
  });

  it("10. Claim message generation: validates input and returns structured draft", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.doMock("@google/genai", () => {
      return {
        Type: {
          OBJECT: "OBJECT",
          STRING: "STRING",
          NUMBER: "NUMBER",
          INTEGER: "INTEGER",
          ARRAY: "ARRAY",
          BOOLEAN: "BOOLEAN",
        },
        GoogleGenAI: class {
          models = {
            generateContent: vi.fn().mockResolvedValue({
              text: JSON.stringify({
                subject: "Return Request — Order #ORD-100",
                body: "Hello Support,\n\nI would like to request a return for Wireless Mouse purchased on 2026-12-10 under your 30-day return policy.",
                policyBasis: "30 days from purchase date stated on receipt.",
                eligibilityConfirmed: true,
                warnings: [],
              }),
            }),
          };
        },
      };
    });

    vi.resetModules();
    const { POST } = await import("@/app/api/generate-claim/route");

    const req = new NextRequest("http://localhost:3000/api/generate-claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        claimType: "return_request",
        purchase: {
          storeName: "TechStore",
          productName: "Wireless Mouse",
          purchaseDate: "2026-12-10",
          purchasePrice: 39.99,
          currency: "USD",
          orderId: "ORD-100",
          returnPolicyText: "30 days from purchase date",
          returnPeriodDays: 30,
          returnStartRule: "purchase_date",
        },
        userDetails: {
          customerName: "Alex",
          issueDescription: "Scroll wheel is stiff.",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.draft.subject).toContain("ORD-100");
    expect(data.draft.eligibilityConfirmed).toBe(true);
  });

  it("11. Health check endpoint: returns structured status without leaking secrets", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIzaSyFakeKeyForTest1234567890");
    const { GET } = await import("@/app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.checks.gemini.configured).toBe(true);
    expect(JSON.stringify(json)).not.toContain("AIzaSyFakeKeyForTest");
  });

  it("12. Gemini error classification: never retries quota or invalid key errors", () => {
    const quotaErr = classifyGeminiError(new Error("429 RESOURCE_EXHAUSTED quota exceeded"));
    expect(quotaErr).toBeInstanceOf(GeminiQuotaError);

    const keyErr = classifyGeminiError(new Error("403 API_KEY_INVALID"));
    expect(keyErr).toBeInstanceOf(GeminiConfigError);

    const transientErr = classifyGeminiError(new Error("503 Service Unavailable"));
    expect(transientErr).toBeInstanceOf(GeminiApiError);
    expect((transientErr as GeminiApiError).retryable).toBe(true);
  });

  it("13. Daily monitor cron endpoint: enforces CRON_SECRET", async () => {
    vi.stubEnv("CRON_SECRET", "super-secret-cron-token");
    const { GET } = await import("@/app/api/cron/daily-monitor/route");

    const unauthReq = new NextRequest("http://localhost:3000/api/cron/daily-monitor");
    const unauthRes = await GET(unauthReq);
    expect(unauthRes.status).toBe(401);
  });
});
