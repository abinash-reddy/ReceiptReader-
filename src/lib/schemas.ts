import { z } from "zod";

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export const ALLOWED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".pdf"] as const;

export const ReturnStartRuleSchema = z
  .enum(["purchase_date", "delivery_date", "unknown"])
  .nullable()
  .optional();

export const WarrantyStartRuleSchema = z
  .enum(["purchase_date", "delivery_date", "registration_date", "unknown"])
  .nullable()
  .optional();

export const ReceiptExtractionSchema = z.object({
  storeName: z.string().nullable().default(null),
  productName: z.string().nullable().default(null),
  purchaseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .catch(null)
    .default(null),
  purchasePrice: z.number().nonnegative().nullable().catch(null).default(null),
  currency: z.string().nullable().default(null),
  receiptNumber: z.string().nullable().default(null),
  orderId: z.string().nullable().default(null),
  paymentMethod: z.string().nullable().default(null),
  returnPolicyText: z.string().nullable().default(null),
  returnPeriodDays: z.number().int().positive().nullable().catch(null).default(null),
  returnStartRule: ReturnStartRuleSchema.default(null),
  warrantyDuration: z.string().nullable().default(null),
  warrantyDurationMonths: z.number().positive().nullable().catch(null).default(null),
  warrantyStartRule: WarrantyStartRuleSchema.default(null),
  warrantyStartDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .catch(null)
    .default(null),
  warrantyTerms: z.string().nullable().default(null),
  confidence: z
    .record(z.string(), z.number().min(0).max(1))
    .catch({})
    .default({}),
  missingFields: z.array(z.string()).catch([]).default([]),
  extractionNotes: z.string().nullable().optional().default(null),
});

export type ReceiptExtraction = z.infer<typeof ReceiptExtractionSchema>;

export const ClaimTypeSchema = z.enum([
  "warranty_claim",
  "return_request",
  "refund_followup",
  "product_replacement",
]);

export type ClaimType = z.infer<typeof ClaimTypeSchema>;

export const GenerateClaimRequestSchema = z.object({
  claimType: ClaimTypeSchema,
  purchase: ReceiptExtractionSchema,
  userDetails: z.object({
    customerName: z.string().max(120).optional().default(""),
    issueDescription: z.string().max(2000).optional().default(""),
    orderOrTrackingRef: z.string().max(120).optional().default(""),
    preferredResolution: z.string().max(300).optional().default(""),
  }),
});

export type GenerateClaimRequest = z.infer<typeof GenerateClaimRequestSchema>;

export const ClaimDraftResponseSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
  policyBasis: z.string(),
  eligibilityConfirmed: z.boolean(),
  warnings: z.array(z.string()).default([]),
});

export type ClaimDraftResponse = z.infer<typeof ClaimDraftResponseSchema>;

export type DeadlineStatus =
  | "Active"
  | "Expiring Soon"
  | "Expired"
  | "Information Missing";

export interface CalculatedTimelineItem {
  id: string;
  label: string;
  date: string | null;
  status: DeadlineStatus;
  isEstimate: boolean;
  explanation: string;
}

export interface DeadlineCalculationResult {
  returnDeadline: string | null;
  returnStatus: DeadlineStatus;
  returnIsEstimate: boolean;
  returnExplanation: string;
  warrantyExpiry: string | null;
  warrantyStatus: DeadlineStatus;
  warrantyIsEstimate: boolean;
  warrantyExplanation: string;
  overallStatus: DeadlineStatus;
  missingPolicyPrompts: string[];
  timeline: CalculatedTimelineItem[];
}

export interface PurchaseRecord {
  id: string;
  createdAt: string;
  fileName: string;
  fileType: string;
  category: "electronics" | "apparel" | "home" | "office" | "other";
  extraction: ReceiptExtraction;
  deadlines: DeadlineCalculationResult;
}
