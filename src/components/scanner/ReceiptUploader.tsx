"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  FileText,
  Image as ImageIcon,
  ScanLine,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { validateReceiptFile } from "@/lib/file-validation";
import { DeadlineCalculationResult, ReceiptExtraction } from "@/lib/schemas";

interface ReceiptUploaderProps {
  onScanComplete: (result: {
    extraction: ReceiptExtraction;
    deadlines: DeadlineCalculationResult;
    file: File;
  }) => void;
}

export function ReceiptUploader({ onScanComplete }: ReceiptUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelection = useCallback(
    (file: File) => {
      setError(null);
      const validation = validateReceiptFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });

      if (!validation.valid) {
        setError(validation.error || "Invalid file.");
        return;
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      const url = URL.createObjectURL(file);
      setSelectedFile(file);
      setPreviewUrl(url);
      setProgress(0);
    },
    [previewUrl]
  );

  const handleRemoveFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setError(null);
    setProgress(0);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelection(file);
  };

  const handleScanReceipt = async () => {
    if (!selectedFile) return;
    setError(null);
    setIsScanning(true);
    setProgress(15);

    const progressTimer = setInterval(() => {
      setProgress((prev) => (prev < 85 ? prev + 10 : prev));
    }, 350);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/scan-receipt", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Failed to scan receipt.");
      }

      setProgress(100);
      onScanComplete({
        extraction: data.extraction,
        deadlines: data.deadlines,
        file: selectedFile,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred during scanning."
      );
      setProgress(0);
    } finally {
      clearInterval(progressTimer);
      setIsScanning(false);
    }
  };

  const isPdf = selectedFile?.type === "application/pdf";

  return (
    <Card className="glass-panel glass-panel-glow overflow-hidden transition-all">
      <CardHeader className="border-b border-[#38BDF8]/15 bg-[#0B1120]/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-xl">
              <ScanLine className="h-5 w-5 text-[#38BDF8]" />
              Upload &amp; Scan Receipt
            </CardTitle>
            <CardDescription className="mt-1">
              Supports PNG, JPG, JPEG, WEBP, and PDF up to 5 MB. Confirmed receipts are stored in your private encrypted vault.
            </CardDescription>
          </div>
          <span className="rounded-full border border-[#FBBF24]/35 bg-[#FBBF24]/15 px-3 py-1 text-xs font-semibold text-[#FBBF24]">
            Max 5 MB
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelection(file);
          }}
        />

        {!selectedFile ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-200 ${
              isDragging
                ? "border-[#38BDF8] bg-[#38BDF8]/10 scale-[1.01]"
                : "border-[#94A3B8]/25 bg-[#0B1120]/50 hover:border-[#38BDF8]/60 hover:bg-[#0B1120]/80"
            }`}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8] transition-transform group-hover:scale-105">
              <UploadCloud className="h-8 w-8" />
            </div>
            <p className="mt-4 text-base font-bold text-[#F8FAFC]">
              Drag &amp; drop your receipt here, or{" "}
              <span className="text-[#38BDF8] underline decoration-[#FB7185] underline-offset-4">
                browse files
              </span>
            </p>
            <p className="mt-1.5 text-xs text-[#94A3B8]">
              PNG, JPG, JPEG, WEBP, or PDF • Up to 5 MB • Safe server-side validation
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="relative overflow-hidden rounded-2xl border border-[#38BDF8]/20 bg-[#0B1120]/75">
              <AnimatePresence>
                {isScanning && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="pointer-events-none absolute inset-0 z-20 bg-[#0B1120]/60 backdrop-blur-[1px]"
                  >
                    <motion.div
                      initial={{ top: "0%" }}
                      animate={{ top: ["0%", "95%", "0%"] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                      className="absolute inset-x-0 h-1.5 bg-gradient-to-r from-[#38BDF8] via-[#FB7185] to-[#38BDF8] shadow-[0_0_24px_rgba(53,217,245,0.95)]"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="rounded-2xl border border-[#38BDF8]/40 bg-[#131C31]/95 px-5 py-3 text-sm font-semibold text-[#F8FAFC] shadow-xl">
                        Protection Agent is extracting purchase &amp; policy terms...
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex max-h-[340px] min-h-[220px] items-center justify-center p-4">
                {isPdf && previewUrl ? (
                  <iframe
                    src={previewUrl}
                    title="Receipt PDF Preview"
                    className="h-[300px] w-full rounded-xl border border-[#94A3B8]/20 bg-[#131C31]"
                  />
                ) : previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Uploaded receipt preview"
                    className="max-h-[300px] w-auto rounded-xl object-contain shadow-md"
                  />
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#94A3B8]/15 bg-[#0B1120]/70 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
                  {isPdf ? <FileText className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
                </div>
                <div>
                  <p className="max-w-[220px] truncate text-sm font-bold text-[#F8FAFC] sm:max-w-xs">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    {(selectedFile.size / 1024).toFixed(1)} KB • {selectedFile.type}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleRemoveFile}
                  disabled={isScanning}
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </Button>
                <Button
                  type="button"
                  variant="coral"
                  onClick={handleScanReceipt}
                  disabled={isScanning}
                >
                  <Sparkles className="h-4 w-4" />
                  {isScanning ? "Scanning..." : "Extract with AI"}
                </Button>
              </div>
            </div>

            {(isScanning || progress > 0) && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-[#94A3B8]">
                  <span>{isScanning ? "Analyzing receipt with Gemini AI..." : "Scan complete"}</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B1120]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#FB7185] to-[#34D399] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#FB7185]/40 bg-[#FB7185]/15 p-3.5 text-sm text-[#FB7185]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
