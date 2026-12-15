"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  Edit3,
  Info,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { calculateDeadlines } from "@/lib/deadlines";
import { PurchaseRecord, ReceiptExtraction } from "@/lib/schemas";
import { formatDateDisplay } from "@/lib/utils";

interface ExtractionReviewProps {
  initialExtraction: ReceiptExtraction;
  file: File;
  isSaving: boolean;
  saveError: string | null;
  onConfirmAndSave: (payload: {
    extraction: ReceiptExtraction;
    category: PurchaseRecord["category"];
    file: File;
  }) => void;
  onDiscard: () => void;
}

export function ExtractionReview({
  initialExtraction,
  file,
  isSaving,
  saveError,
  onConfirmAndSave,
  onDiscard,
}: ExtractionReviewProps) {
  const [draft, setDraft] = useState<ReceiptExtraction>(initialExtraction);
  const [category, setCategory] = useState<PurchaseRecord["category"]>("electronics");

  const deadlines = useMemo(() => calculateDeadlines(draft), [draft]);

  const updateField = <K extends keyof ReceiptExtraction>(
    key: K,
    value: ReceiptExtraction[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <Card className="glass-panel">
      <CardHeader className="border-b border-[#38BDF8]/15 bg-[#0B1120]/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Edit3 className="h-5 w-5 text-[#FB7185]" />
              Confirm Extracted Purchase Details
            </CardTitle>
            <CardDescription className="mt-1">
              Review AI-extracted fields and enter any missing return or warranty terms before saving to your persistent vault.
            </CardDescription>
          </div>
          <StatusBadge status={deadlines.overallStatus} />
        </div>
      </CardHeader>

      <CardContent className="space-y-6 p-6">
        {draft.extractionNotes && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 p-3.5 text-xs text-[#F8FAFC]">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
            <div>
              <span className="font-bold text-[#38BDF8]">AI Extraction Note: </span>
              {draft.extractionNotes}
            </div>
          </div>
        )}

        {draft.missingFields.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#FBBF24]/35 bg-[#FBBF24]/10 p-3.5 text-xs text-[#FBBF24]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <span className="font-bold">Missing or illegible on receipt: </span>
              {draft.missingFields.join(", ")}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Store Name
            </label>
            <Input
              value={draft.storeName ?? ""}
              placeholder="Not detected"
              onChange={(e) => updateField("storeName", e.target.value || null)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Product Name
            </label>
            <Input
              value={draft.productName ?? ""}
              placeholder="Not detected"
              onChange={(e) => updateField("productName", e.target.value || null)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Category
            </label>
            <Select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as PurchaseRecord["category"])
              }
            >
              <option value="electronics">Electronics</option>
              <option value="apparel">Apparel</option>
              <option value="home">Home &amp; Appliances</option>
              <option value="office">Office &amp; Supplies</option>
              <option value="other">Other</option>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Purchase Date (YYYY-MM-DD)
            </label>
            <Input
              type="date"
              value={draft.purchaseDate ?? ""}
              onChange={(e) => updateField("purchaseDate", e.target.value || null)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Purchase Price
            </label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={draft.purchasePrice ?? ""}
              placeholder="Unknown"
              onChange={(e) => {
                const val = e.target.value;
                updateField("purchasePrice", val === "" ? null : Number.parseFloat(val));
              }}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Currency
            </label>
            <Input
              value={draft.currency ?? ""}
              placeholder="e.g. USD"
              onChange={(e) => updateField("currency", e.target.value || null)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Receipt Number
            </label>
            <Input
              value={draft.receiptNumber ?? ""}
              placeholder="Not detected"
              onChange={(e) => updateField("receiptNumber", e.target.value || null)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Order ID
            </label>
            <Input
              value={draft.orderId ?? ""}
              placeholder="Not detected"
              onChange={(e) => updateField("orderId", e.target.value || null)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Payment Method
            </label>
            <Input
              value={draft.paymentMethod ?? ""}
              placeholder="Not detected"
              onChange={(e) => updateField("paymentMethod", e.target.value || null)}
            />
          </div>
        </div>

        {/* Return & Warranty Policy Section */}
        <div className="grid gap-6 rounded-2xl border border-[#94A3B8]/15 bg-[#0B1120]/55 p-5 lg:grid-cols-2">
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#38BDF8]">Return Policy Details</h4>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                Return Policy Text (stated on receipt)
              </label>
              <Textarea
                value={draft.returnPolicyText ?? ""}
                placeholder="No return policy found on receipt. Enter manually if known."
                onChange={(e) =>
                  updateField("returnPolicyText", e.target.value || null)
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Return Window (Days)
                </label>
                <Input
                  type="number"
                  min="1"
                  value={draft.returnPeriodDays ?? ""}
                  placeholder="e.g. 30"
                  onChange={(e) =>
                    updateField(
                      "returnPeriodDays",
                      e.target.value ? Number.parseInt(e.target.value, 10) : null
                    )
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Return Start Rule
                </label>
                <Select
                  value={draft.returnStartRule ?? ""}
                  onChange={(e) =>
                    updateField(
                      "returnStartRule",
                      (e.target.value || null) as ReceiptExtraction["returnStartRule"]
                    )
                  }
                >
                  <option value="">Not specified</option>
                  <option value="purchase_date">Purchase Date</option>
                  <option value="delivery_date">Delivery Date</option>
                  <option value="unknown">Unknown</option>
                </Select>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#FB7185]">Warranty Details</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Warranty Duration
                </label>
                <Input
                  value={draft.warrantyDuration ?? ""}
                  placeholder="e.g. 1 Year"
                  onChange={(e) =>
                    updateField("warrantyDuration", e.target.value || null)
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Duration (Months)
                </label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={draft.warrantyDurationMonths ?? ""}
                  placeholder="e.g. 12"
                  onChange={(e) =>
                    updateField(
                      "warrantyDurationMonths",
                      e.target.value ? Number.parseFloat(e.target.value) : null
                    )
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Warranty Start Rule
                </label>
                <Select
                  value={draft.warrantyStartRule ?? ""}
                  onChange={(e) =>
                    updateField(
                      "warrantyStartRule",
                      (e.target.value || null) as ReceiptExtraction["warrantyStartRule"]
                    )
                  }
                >
                  <option value="">Not specified</option>
                  <option value="purchase_date">Purchase Date</option>
                  <option value="delivery_date">Delivery Date</option>
                  <option value="registration_date">Registration Date</option>
                  <option value="unknown">Unknown</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Warranty Start Date
                </label>
                <Input
                  type="date"
                  value={draft.warrantyStartDate ?? ""}
                  onChange={(e) =>
                    updateField("warrantyStartDate", e.target.value || null)
                  }
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                Warranty Conditions / Terms
              </label>
              <Input
                value={draft.warrantyTerms ?? ""}
                placeholder="No warranty terms stated"
                onChange={(e) => updateField("warrantyTerms", e.target.value || null)}
              />
            </div>
          </div>
        </div>

        {/* Live Deadline Calculation & Timeline */}
        <div className="rounded-2xl border border-[#38BDF8]/25 bg-[#0B1120]/70 p-5">
          <div className="mb-4 flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[#38BDF8]" />
            <h4 className="text-sm font-bold text-[#F8FAFC]">
              Calculated Deadlines &amp; Monitoring Timeline
            </h4>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#94A3B8]/15 bg-[#131C31]/80 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                  Return Deadline
                </span>
                <StatusBadge status={deadlines.returnStatus} />
              </div>
              <p className="mt-2 text-lg font-extrabold text-[#F8FAFC]">
                {deadlines.returnDeadline
                  ? formatDateDisplay(deadlines.returnDeadline)
                  : "Cannot calculate"}
                {deadlines.returnIsEstimate && (
                  <span className="ml-2 rounded-full border border-[#FBBF24]/35 bg-[#FBBF24]/15 px-2 py-0.5 text-[11px] font-semibold text-[#FBBF24]">
                    Estimated
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {deadlines.returnExplanation}
              </p>
            </div>

            <div className="rounded-2xl border border-[#94A3B8]/15 bg-[#131C31]/80 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                  Warranty Expiry
                </span>
                <StatusBadge status={deadlines.warrantyStatus} />
              </div>
              <p className="mt-2 text-lg font-extrabold text-[#F8FAFC]">
                {deadlines.warrantyExpiry
                  ? formatDateDisplay(deadlines.warrantyExpiry)
                  : "Cannot calculate"}
                {deadlines.warrantyIsEstimate && (
                  <span className="ml-2 rounded-full border border-[#FBBF24]/35 bg-[#FBBF24]/15 px-2 py-0.5 text-[11px] font-semibold text-[#FBBF24]">
                    Estimated
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {deadlines.warrantyExplanation}
              </p>
            </div>
          </div>

          {deadlines.timeline.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-[#94A3B8]/15 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                Date Timeline
              </p>
              <div className="flex flex-col gap-2">
                {deadlines.timeline.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#94A3B8]/10 bg-[#131C31]/70 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 text-[#34D399]" />
                      <span className="font-bold text-[#F8FAFC]">{item.label}</span>
                      <span className="text-[#94A3B8]">• {item.explanation}</span>
                    </div>
                    <span className="font-mono font-bold text-[#38BDF8]">
                      {formatDateDisplay(item.date)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {deadlines.missingPolicyPrompts.length > 0 && (
            <div className="mt-4 space-y-1 rounded-xl border border-[#FB7185]/35 bg-[#FB7185]/10 p-3 text-xs text-[#FB7185]">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="h-4 w-4" />
                Manual Input Needed for Complete Tracking
              </div>
              <ul className="list-disc space-y-0.5 pl-5">
                {deadlines.missingPolicyPrompts.map((prompt, i) => (
                  <li key={i}>{prompt}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {saveError && (
          <div className="rounded-2xl border border-[#FB7185]/40 bg-[#FB7185]/15 p-3.5 text-xs text-[#FB7185]">
            {saveError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={onDiscard} disabled={isSaving}>
            <X className="h-4 w-4" />
            Discard
          </Button>
          <Button
            type="button"
            variant="coral"
            disabled={isSaving}
            onClick={() => onConfirmAndSave({ extraction: draft, category, file })}
          >
            <Save className="h-4 w-4" />
            {isSaving ? "Saving to Vault..." : "Confirm & Save to Vault"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
