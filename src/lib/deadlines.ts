import {
  CalculatedTimelineItem,
  DeadlineCalculationResult,
  DeadlineStatus,
  ReceiptExtraction,
} from "./schemas";

const EXPIRING_SOON_DAYS = 7;
const WARRANTY_EXPIRING_SOON_DAYS = 30;

function parseIsoDateUtc(isoDate: string | null | undefined): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function toIsoDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDaysUtc(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMonthsUtc(date: Date, months: number): Date {
  const wholeMonths = Math.floor(months);
  const fractionalDays = Math.round((months - wholeMonths) * 30);
  const next = new Date(date.getTime());
  const originalDay = next.getUTCDate();
  next.setUTCMonth(next.getUTCMonth() + wholeMonths);
  // Handle month-end overflow (e.g., Jan 31 + 1 month -> Feb 28/29)
  if (next.getUTCDate() < originalDay) {
    next.setUTCDate(0);
  }
  if (fractionalDays > 0) {
    next.setUTCDate(next.getUTCDate() + fractionalDays);
  }
  return next;
}

function diffDaysUtc(target: Date, reference: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const targetMidnight = Date.UTC(
    target.getUTCFullYear(),
    target.getUTCMonth(),
    target.getUTCDate()
  );
  const refMidnight = Date.UTC(
    reference.getUTCFullYear(),
    reference.getUTCMonth(),
    reference.getUTCDate()
  );
  return Math.round((targetMidnight - refMidnight) / msPerDay);
}

export function parseReturnDaysFromText(text: string | null | undefined): number | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  if (
    lower.includes("no return") ||
    lower.includes("final sale") ||
    lower.includes("non-returnable") ||
    lower.includes("not returnable")
  ) {
    return null;
  }
  const dayMatch = lower.match(/\b(\d{1,3})\s*[- ]?\s*days?\b/);
  if (dayMatch) {
    const val = Number.parseInt(dayMatch[1], 10);
    return val > 0 && val <= 3650 ? val : null;
  }
  const weekMatch = lower.match(/\b(\d{1,2})\s*[- ]?\s*weeks?\b/);
  if (weekMatch) {
    const val = Number.parseInt(weekMatch[1], 10) * 7;
    return val > 0 ? val : null;
  }
  return null;
}

export function parseWarrantyMonthsFromText(text: string | null | undefined): number | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  if (lower.includes("no warranty") || lower.includes("as-is") || lower.includes("as is")) {
    return null;
  }
  const yearMatch = lower.match(/\b(\d{1,2}(?:\.\d+)?)\s*[- ]?\s*(?:year|yr)s?\b/);
  if (yearMatch) {
    const val = Number.parseFloat(yearMatch[1]) * 12;
    return val > 0 && val <= 1200 ? val : null;
  }
  const monthMatch = lower.match(/\b(\d{1,3})\s*[- ]?\s*(?:month|mo)s?\b/);
  if (monthMatch) {
    const val = Number.parseInt(monthMatch[1], 10);
    return val > 0 && val <= 1200 ? val : null;
  }
  const dayMatch = lower.match(/\b(\d{1,4})\s*[- ]?\s*days?\b/);
  if (dayMatch) {
    const days = Number.parseInt(dayMatch[1], 10);
    if (days > 0) {
      return Number((days / 30).toFixed(2));
    }
  }
  return null;
}

function classifyDeadlineStatus(
  deadlineDate: Date,
  referenceDate: Date,
  expiringSoonThresholdDays: number
): DeadlineStatus {
  const daysRemaining = diffDaysUtc(deadlineDate, referenceDate);
  if (daysRemaining < 0) return "Expired";
  if (daysRemaining <= expiringSoonThresholdDays) return "Expiring Soon";
  return "Active";
}

export function calculateDeadlines(
  extraction: ReceiptExtraction,
  referenceDate: Date = new Date()
): DeadlineCalculationResult {
  const purchaseDate = parseIsoDateUtc(extraction.purchaseDate);
  const missingPolicyPrompts: string[] = [];
  const timeline: CalculatedTimelineItem[] = [];

  if (purchaseDate && extraction.purchaseDate) {
    timeline.push({
      id: "purchase",
      label: "Purchase Date",
      date: extraction.purchaseDate,
      status: "Active",
      isEstimate: false,
      explanation: "Extracted purchase date from receipt.",
    });
  } else {
    missingPolicyPrompts.push(
      "Purchase date is missing. Enter the purchase date manually to enable date-based tracking."
    );
  }

  // --- Return Deadline Calculation ---
  let returnDeadline: string | null = null;
  let returnStatus: DeadlineStatus = "Information Missing";
  let returnIsEstimate = false;
  let returnExplanation = "";

  const returnDays =
    extraction.returnPeriodDays ?? parseReturnDaysFromText(extraction.returnPolicyText);
  const returnRule = extraction.returnStartRule;

  if (!extraction.returnPolicyText && !returnDays) {
    returnExplanation =
      "No return policy was found on the receipt. Return eligibility cannot be assumed; enter the store's return window manually if known.";
    missingPolicyPrompts.push(
      "Return policy is missing. Enter return period (days) and start rule manually if applicable."
    );
  } else if (
    extraction.returnPolicyText &&
    /no return|final sale|non-returnable|not returnable/i.test(extraction.returnPolicyText)
  ) {
    returnStatus = "Expired";
    returnExplanation = `Receipt states non-returnable / final sale ("${extraction.returnPolicyText}").`;
  } else if (!returnDays) {
    returnExplanation =
      "Return policy text is present, but a specific return window (in days) is not stated.";
    missingPolicyPrompts.push(
      "Return window duration is unclear. Specify the return period in days."
    );
  } else if (!returnRule || returnRule === "unknown") {
    returnExplanation = `Return window (${returnDays} days) is known, but the starting rule (purchase date vs. delivery date) is not stated.`;
    missingPolicyPrompts.push(
      "Return starting rule is unknown. Select whether the return window starts on purchase date or delivery date."
    );
  } else if (returnRule === "delivery_date") {
    returnExplanation = `Return policy is ${returnDays} days from delivery date, which is not recorded on this receipt.`;
    missingPolicyPrompts.push(
      "Return policy starts from delivery date. Enter delivery date or switch rule if purchased in-store."
    );
  } else if (!purchaseDate) {
    returnExplanation = `Return policy is ${returnDays} days from purchase date, but the purchase date is missing.`;
  } else {
    const deadlineDate = addDaysUtc(purchaseDate, returnDays);
    returnDeadline = toIsoDateUtc(deadlineDate);
    returnStatus = classifyDeadlineStatus(
      deadlineDate,
      referenceDate,
      EXPIRING_SOON_DAYS
    );
    returnIsEstimate =
      !extraction.returnPeriodDays ||
      Boolean(
        extraction.returnPolicyText &&
          /business days|receipt|unopened|original packaging|conditions/i.test(
            extraction.returnPolicyText
          )
      );
    returnExplanation = `${returnDays} days from purchase date (${extraction.purchaseDate})${
      returnIsEstimate ? " — estimated based on stated policy text." : "."
    }`;

    timeline.push({
      id: "return-deadline",
      label: returnIsEstimate ? "Return Deadline (Estimated)" : "Return Deadline",
      date: returnDeadline,
      status: returnStatus,
      isEstimate: returnIsEstimate,
      explanation: returnExplanation,
    });
  }

  // --- Warranty Expiry Calculation ---
  let warrantyExpiry: string | null = null;
  let warrantyStatus: DeadlineStatus = "Information Missing";
  let warrantyIsEstimate = false;
  let warrantyExplanation = "";

  const warrantyMonths =
    extraction.warrantyDurationMonths ??
    parseWarrantyMonthsFromText(extraction.warrantyDuration);
  const explicitWarrantyStart = parseIsoDateUtc(extraction.warrantyStartDate);
  const warrantyRule = extraction.warrantyStartRule;

  if (!extraction.warrantyDuration && !warrantyMonths) {
    warrantyExplanation =
      "No explicit warranty duration was stated on the receipt. Do not assume statutory or manufacturer warranty without documentation.";
    missingPolicyPrompts.push(
      "Warranty duration is missing. Enter warranty length and start rule manually if covered."
    );
  } else if (!warrantyMonths) {
    warrantyExplanation = `Warranty text ("${extraction.warrantyDuration}") could not be converted to a clear duration.`;
    missingPolicyPrompts.push(
      "Warranty duration is ambiguous. Enter the warranty duration in months."
    );
  } else {
    let startDate: Date | null = null;
    let startSource = "";

    if (explicitWarrantyStart) {
      startDate = explicitWarrantyStart;
      startSource = `explicit warranty start date (${extraction.warrantyStartDate})`;
    } else if (warrantyRule === "purchase_date" && purchaseDate) {
      startDate = purchaseDate;
      startSource = `purchase date (${extraction.purchaseDate})`;
    } else if (!warrantyRule || warrantyRule === "unknown") {
      warrantyExplanation = `Warranty duration (${extraction.warrantyDuration || `${warrantyMonths} months`}) is stated, but the warranty start rule is not specified (we do not assume it starts on the purchase date).`;
      missingPolicyPrompts.push(
        "Warranty start rule is unknown. Confirm whether warranty starts on purchase date, delivery date, or registration date."
      );
    } else if (warrantyRule === "delivery_date" || warrantyRule === "registration_date") {
      warrantyExplanation = `Warranty starts on ${warrantyRule.replace("_", " ")}, which is not recorded. Enter the warranty start date manually.`;
      missingPolicyPrompts.push(
        `Warranty starts on ${warrantyRule.replace("_", " ")}. Enter that start date to calculate expiry.`
      );
    } else if (!purchaseDate) {
      warrantyExplanation = `Warranty starts on purchase date, but the purchase date is missing.`;
    }

    if (startDate) {
      const expiryDate = addMonthsUtc(startDate, warrantyMonths);
      warrantyExpiry = toIsoDateUtc(expiryDate);
      warrantyStatus = classifyDeadlineStatus(
        expiryDate,
        referenceDate,
        WARRANTY_EXPIRING_SOON_DAYS
      );
      warrantyIsEstimate =
        !extraction.warrantyDurationMonths ||
        Boolean(extraction.warrantyTerms && extraction.warrantyTerms.length > 0);
      warrantyExplanation = `${
        extraction.warrantyDuration || `${warrantyMonths} months`
      } from ${startSource}${
        warrantyIsEstimate ? " — estimated; check warranty conditions." : "."
      }`;

      timeline.push({
        id: "warranty-expiry",
        label: warrantyIsEstimate ? "Warranty Expiry (Estimated)" : "Warranty Expiry",
        date: warrantyExpiry,
        status: warrantyStatus,
        isEstimate: warrantyIsEstimate,
        explanation: warrantyExplanation,
      });
    }
  }

  // Sort timeline chronologically
  timeline.sort((a, b) => {
    if (!a.date || !b.date) return 0;
    return a.date.localeCompare(b.date);
  });

  // Determine overall status
  const statuses = [returnStatus, warrantyStatus];
  let overallStatus: DeadlineStatus = "Information Missing";
  if (statuses.includes("Expiring Soon")) {
    overallStatus = "Expiring Soon";
  } else if (statuses.includes("Active")) {
    overallStatus = "Active";
  } else if (statuses.every((s) => s === "Expired")) {
    overallStatus = "Expired";
  } else if (statuses.includes("Expired") && statuses.includes("Information Missing")) {
    overallStatus = "Information Missing";
  }

  return {
    returnDeadline,
    returnStatus,
    returnIsEstimate,
    returnExplanation,
    warrantyExpiry,
    warrantyStatus,
    warrantyIsEstimate,
    warrantyExplanation,
    overallStatus,
    missingPolicyPrompts,
    timeline,
  };
}
