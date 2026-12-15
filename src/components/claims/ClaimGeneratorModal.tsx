"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ClaimDraftResponse, ClaimType, PurchaseRecord } from "@/lib/schemas";

interface ClaimGeneratorModalProps {
  record: PurchaseRecord;
  onClose: () => void;
}

export function ClaimGeneratorModal({
  record,
  onClose,
}: ClaimGeneratorModalProps) {
  const [claimType, setClaimType] = useState<ClaimType>("return_request");
  const [customerName, setCustomerName] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [preferredResolution, setPreferredResolution] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ClaimDraftResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);
    try {
      const response = await fetch("/api/generate-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claimType,
          purchase: record.extraction,
          userDetails: {
            customerName,
            issueDescription,
            orderOrTrackingRef:
              record.extraction.orderId || record.extraction.receiptNumber || "",
            preferredResolution,
          },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Failed to generate claim message.");
      }
      setDraft(data.draft);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate claim draft."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!draft) return;
    const fullText = `Subject: ${draft.subject}\n\n${draft.body}`;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/80 p-4 backdrop-blur-md">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#38BDF8]/25 bg-[#131C31] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#94A3B8]/15 pb-4">
          <div>
            <h3 className="flex items-center gap-2 text-xl font-extrabold text-[#F8FAFC]">
              <Mail className="h-5 w-5 text-[#38BDF8]" />
              AI Claim Message Assistant
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {record.extraction.productName || "Unnamed Product"} •{" "}
              {record.extraction.storeName || "Unknown Store"}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
                Message Type
              </label>
              <Select
                value={claimType}
                onChange={(e) => setClaimType(e.target.value as ClaimType)}
              >
                <option value="warranty_claim">Warranty Claim Email</option>
                <option value="return_request">Return Request Email</option>
                <option value="refund_followup">Refund Follow-Up Message</option>
                <option value="product_replacement">
                  Product Replacement Request
                </option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
                Your Name (optional)
              </label>
              <Input
                value={customerName}
                placeholder="e.g. Alex Morgan"
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Issue / Reason Details
            </label>
            <Textarea
              value={issueDescription}
              placeholder="Describe the defect, return reason, or refund delay..."
              onChange={(e) => setIssueDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Preferred Resolution (optional)
            </label>
            <Input
              value={preferredResolution}
              placeholder="e.g. Full refund to original payment method, or unit replacement"
              onChange={(e) => setPreferredResolution(e.target.value)}
            />
          </div>

          <div className="flex justify-end">
            <Button
              variant="coral"
              onClick={handleGenerate}
              disabled={isGenerating}
            >
              <Sparkles className="h-4 w-4" />
              {isGenerating ? "Drafting Message..." : "Generate Policy-Grounded Draft"}
            </Button>
          </div>

          {error && (
            <div className="rounded-2xl border border-[#FB7185]/40 bg-[#FB7185]/15 p-3 text-xs text-[#FB7185]">
              {error}
            </div>
          )}

          {draft && (
            <div className="space-y-4 rounded-2xl border border-[#38BDF8]/25 bg-[#0B1120]/85 p-5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {draft.eligibilityConfirmed ? (
                  <Badge variant="active">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Policy-Supported Eligibility
                  </Badge>
                ) : (
                  <Badge variant="expiring">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Eligibility Unconfirmed — Inquiry Draft
                  </Badge>
                )}

                <Button variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#34D399]" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy Email
                    </>
                  )}
                </Button>
              </div>

              <p className="text-xs text-[#94A3B8]">
                <span className="font-bold text-[#F8FAFC]">Policy Basis: </span>
                {draft.policyBasis}
              </p>

              {draft.warnings.length > 0 && (
                <div className="rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24]">
                  <ul className="list-disc space-y-0.5 pl-4">
                    {draft.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Subject (Editable)
                </label>
                <Input
                  value={draft.subject}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, subject: e.target.value } : prev
                    )
                  }
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#94A3B8]">
                  Message Body (Editable)
                </label>
                <Textarea
                  className="min-h-[200px] font-sans leading-relaxed"
                  value={draft.body}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, body: e.target.value } : prev
                    )
                  }
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
