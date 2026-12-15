import { GoogleGenAI, Type } from "@google/genai";
import {
  ClaimDraftResponse,
  ClaimDraftResponseSchema,
  ClaimType,
  GenerateClaimRequest,
  ReceiptExtraction,
  ReceiptExtractionSchema,
} from "./schemas";
import { calculateDeadlines } from "./deadlines";
import { logger } from "./logger";

export class GeminiConfigError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.name = "GeminiConfigError";
    this.status = status;
  }
}

export class GeminiQuotaError extends Error {
  status = 429;
  constructor(message: string) {
    super(message);
    this.name = "GeminiQuotaError";
  }
}

export class GeminiApiError extends Error {
  status: number;
  retryable: boolean;
  constructor(message: string, status = 502, retryable = false) {
    super(message);
    this.name = "GeminiApiError";
    this.status = status;
    this.retryable = retryable;
  }
}

export class GeminiInvalidResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiInvalidResponseError";
  }
}

const DEFAULT_MODEL = "gemini-2.5-flash";
const ATTEMPT_TIMEOUT_MS = 22_000;
const MAX_RETRIES = 2;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured on the server. Add it to .env.local or your Vercel environment variables.",
      503
    );
  }
  return new GoogleGenAI({ apiKey });
}

export function classifyGeminiError(err: unknown): Error {
  if (
    err instanceof GeminiConfigError ||
    err instanceof GeminiQuotaError ||
    err instanceof GeminiApiError ||
    err instanceof GeminiInvalidResponseError
  ) {
    return err;
  }

  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  // Never retry invalid API keys or auth errors
  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return new GeminiConfigError(
      "The configured GEMINI_API_KEY was rejected by Google Gemini. Verify your API key in environment settings.",
      503
    );
  }

  // Never retry quota / rate-limit errors indefinitely
  if (
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("429") ||
    lower.includes("rate limit")
  ) {
    return new GeminiQuotaError(
      "Gemini API quota or rate limit exceeded. Please wait a moment or check your Google AI Studio billing/quota."
    );
  }

  // Temporary upstream / network errors can be retried with bounded backoff
  const isTransient =
    lower.includes("500") ||
    lower.includes("502") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("unavailable") ||
    lower.includes("timeout") ||
    lower.includes("econnreset") ||
    lower.includes("fetch failed");

  return new GeminiApiError(
    `Gemini request failed: ${rawMessage}`,
    isTransient ? 503 : 502,
    isTransient
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(
        new GeminiApiError(
          `${label} timed out after ${ms / 1000}s.`,
          504,
          true
        )
      );
    }, ms);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function withBoundedRetry<T>(
  operation: () => Promise<T>,
  label: string
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await withTimeout(operation(), ATTEMPT_TIMEOUT_MS, label);
    } catch (rawErr) {
      const classified = classifyGeminiError(rawErr);
      lastError = classified;

      // Do NOT retry invalid API keys, quota errors, or invalid schema responses
      if (
        classified instanceof GeminiConfigError ||
        classified instanceof GeminiQuotaError ||
        classified instanceof GeminiInvalidResponseError ||
        (classified instanceof GeminiApiError && !classified.retryable)
      ) {
        throw classified;
      }

      if (attempt < MAX_RETRIES) {
        const delayMs = 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
        logger.warn({
          event: "gemini_retry",
          details: { label, attempt: attempt + 1, delayMs },
          error: classified.message,
        });
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  throw lastError ?? new GeminiApiError(`${label} failed after retries.`, 502, false);
}

const EXTRACTION_SYSTEM_PROMPT = `You are ReceiptRadar AI's strict receipt extraction engine.
Your job is to extract ONLY explicitly stated information from the uploaded purchase receipt image or PDF.

CRITICAL RULES:
1. NEVER invent, guess, or fabricate missing information. If a field is not clearly visible or legible, return null.
2. Dates MUST be in YYYY-MM-DD format if clearly legible; otherwise return null.
3. purchasePrice MUST be a number (total amount paid) or null if unclear.
4. currency MUST be a 3-letter ISO code if known (e.g. "USD", "EUR", "GBP") or the symbol/code printed; otherwise null.
5. returnPolicyText: copy or summarize ONLY the return policy explicitly printed on the receipt. If none is printed, return null.
6. returnPeriodDays: integer number of days ONLY if explicitly stated in the return policy (e.g. "30 days" -> 30). Otherwise null.
7. returnStartRule: "purchase_date" if policy says from purchase/receipt date, "delivery_date" if from delivery, "unknown" if a return period is stated without a clear start rule, or null if no return policy exists.
8. warrantyDuration: string ONLY if a warranty duration is explicitly printed on the receipt (e.g. "1 Year Manufacturer Warranty"). Otherwise null. Do NOT assume statutory warranties.
9. warrantyDurationMonths: numeric months ONLY if warrantyDuration is explicitly stated and unambiguous (e.g. "1 year" -> 12). Otherwise null.
10. warrantyStartRule: "purchase_date" ONLY if explicitly stated that warranty starts on purchase date; "delivery_date" or "registration_date" if stated; "unknown" if warranty is mentioned without stating when it starts; null if no warranty is mentioned.
11. warrantyStartDate: YYYY-MM-DD ONLY if an explicit warranty start date is printed separately; otherwise null.
12. warrantyTerms: explicitly stated warranty conditions/exclusions, or null.
13. confidence: map of field names to confidence scores between 0 and 1.
14. missingFields: list of key field names that were missing or illegible.
15. extractionNotes: brief note if image/PDF is blurry, cropped, or partially illegible. Keep suggestions separate from extracted values.`;

export function parseAndValidateExtractionJson(rawText: string): ReceiptExtraction {
  let parsed: unknown;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/i, "");
    parsed = JSON.parse(cleaned);
  } catch {
    throw new GeminiInvalidResponseError(
      "AI returned malformed JSON that could not be parsed."
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new GeminiInvalidResponseError(
      "AI response was not a structured JSON object."
    );
  }

  const result = ReceiptExtractionSchema.safeParse(parsed);
  if (!result.success) {
    throw new GeminiInvalidResponseError(
      `AI response failed schema validation: ${result.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }

  return result.data;
}

export async function extractReceiptWithGemini(
  fileBuffer: Buffer,
  mimeType: string
): Promise<ReceiptExtraction> {
  const ai = getGeminiClient();
  const base64Data = fileBuffer.toString("base64");

  const response = await withBoundedRetry(
    () =>
      ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  data: base64Data,
                  mimeType,
                },
              },
              {
                text: "Extract all explicitly stated purchase, return policy, and warranty information from this receipt into the required JSON schema. Return null for any unknown or illegible field.",
              },
            ],
          },
        ],
        config: {
          systemInstruction: EXTRACTION_SYSTEM_PROMPT,
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              storeName: { type: Type.STRING, nullable: true },
              productName: { type: Type.STRING, nullable: true },
              purchaseDate: { type: Type.STRING, nullable: true },
              purchasePrice: { type: Type.NUMBER, nullable: true },
              currency: { type: Type.STRING, nullable: true },
              receiptNumber: { type: Type.STRING, nullable: true },
              orderId: { type: Type.STRING, nullable: true },
              paymentMethod: { type: Type.STRING, nullable: true },
              returnPolicyText: { type: Type.STRING, nullable: true },
              returnPeriodDays: { type: Type.INTEGER, nullable: true },
              returnStartRule: {
                type: Type.STRING,
                nullable: true,
                enum: ["purchase_date", "delivery_date", "unknown"],
              },
              warrantyDuration: { type: Type.STRING, nullable: true },
              warrantyDurationMonths: { type: Type.NUMBER, nullable: true },
              warrantyStartRule: {
                type: Type.STRING,
                nullable: true,
                enum: [
                  "purchase_date",
                  "delivery_date",
                  "registration_date",
                  "unknown",
                ],
              },
              warrantyStartDate: { type: Type.STRING, nullable: true },
              warrantyTerms: { type: Type.STRING, nullable: true },
              confidence: {
                type: Type.OBJECT,
                properties: {
                  storeName: { type: Type.NUMBER },
                  productName: { type: Type.NUMBER },
                  purchaseDate: { type: Type.NUMBER },
                  purchasePrice: { type: Type.NUMBER },
                  returnPolicyText: { type: Type.NUMBER },
                  warrantyDuration: { type: Type.NUMBER },
                },
              },
              missingFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              extractionNotes: { type: Type.STRING, nullable: true },
            },
          },
        },
      }),
    "Receipt extraction"
  );

  const text = response.text;
  if (!text) {
    throw new GeminiInvalidResponseError("AI returned an empty response.");
  }

  return parseAndValidateExtractionJson(text);
}

const CLAIM_TYPE_LABELS: Record<ClaimType, string> = {
  warranty_claim: "Warranty Claim Email",
  return_request: "Return Request Email",
  refund_followup: "Refund Follow-Up Message",
  product_replacement: "Product Replacement Request",
};

export function parseAndValidateClaimJson(rawText: string): ClaimDraftResponse {
  let parsed: unknown;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/i, "");
    parsed = JSON.parse(cleaned);
  } catch {
    throw new GeminiInvalidResponseError(
      "AI returned malformed JSON for claim draft."
    );
  }

  const result = ClaimDraftResponseSchema.safeParse(parsed);
  if (!result.success) {
    throw new GeminiInvalidResponseError(
      `Claim draft failed validation: ${result.error.issues
        .map((i) => i.message)
        .join("; ")}`
    );
  }
  return result.data;
}

export async function generateClaimWithGemini(
  input: GenerateClaimRequest
): Promise<ClaimDraftResponse> {
  const ai = getGeminiClient();
  const deadlines = calculateDeadlines(input.purchase);

  const systemInstruction = `You are ReceiptRadar AI's claim drafting assistant.
Draft a clear, polite, professional ${CLAIM_TYPE_LABELS[input.claimType]} based strictly on the provided purchase data and policy status.

CRITICAL RULES:
1. NEVER claim the customer is eligible for a refund, return, or warranty claim unless that eligibility is explicitly established by the provided returnPolicyText / warrantyDuration / deadline status.
2. If policy information is missing or expired, draft a polite inquiry asking the merchant/manufacturer to confirm applicable options rather than asserting guaranteed coverage.
3. Never invent receipt numbers, order IDs, dates, or policy terms not present in the input. Use [Placeholder] only if the user omitted their name or issue details.
4. Set eligibilityConfirmed to true ONLY if the provided policy text and calculated deadline status actively support the requested claim type; otherwise false.
5. Include any important caveats in warnings.`;

  const response = await withBoundedRetry(
    () =>
      ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: JSON.stringify(
                  {
                    claimType: input.claimType,
                    purchase: input.purchase,
                    calculatedDeadlines: {
                      returnDeadline: deadlines.returnDeadline,
                      returnStatus: deadlines.returnStatus,
                      warrantyExpiry: deadlines.warrantyExpiry,
                      warrantyStatus: deadlines.warrantyStatus,
                    },
                    userDetails: input.userDetails,
                  },
                  null,
                  2
                ),
              },
            ],
          },
        ],
        config: {
          systemInstruction,
          temperature: 0.3,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
              policyBasis: { type: Type.STRING },
              eligibilityConfirmed: { type: Type.BOOLEAN },
              warnings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "subject",
              "body",
              "policyBasis",
              "eligibilityConfirmed",
              "warnings",
            ],
          },
        },
      }),
    "Claim draft generation"
  );

  const text = response.text;
  if (!text) {
    throw new GeminiInvalidResponseError("AI returned an empty claim draft.");
  }

  return parseAndValidateClaimJson(text);
}
