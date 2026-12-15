"use client";

import React, { useMemo, useState } from "react";
import {
  Briefcase,
  Calendar,
  Cpu,
  Home as HomeIcon,
  Loader2,
  LogIn,
  Mail,
  Package,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DeadlineStatus, PurchaseRecord } from "@/lib/schemas";
import { formatCurrency, formatDateDisplay } from "@/lib/utils";

interface PurchaseDashboardProps {
  records: PurchaseRecord[];
  isLoading: boolean;
  loadError: string | null;
  isAuthenticated: boolean;
  onRemoveRecord: (id: string) => void;
  onOpenClaimModal: (record: PurchaseRecord) => void;
  onScrollToScanner: () => void;
  onOpenAuth: () => void;
}

function CategoryIcon({ category }: { category: PurchaseRecord["category"] }) {
  switch (category) {
    case "electronics":
      return <Cpu className="h-5 w-5 text-[#38BDF8]" />;
    case "apparel":
      return <ShoppingBag className="h-5 w-5 text-[#FB7185]" />;
    case "home":
      return <HomeIcon className="h-5 w-5 text-[#34D399]" />;
    case "office":
      return <Briefcase className="h-5 w-5 text-[#FBBF24]" />;
    default:
      return <Package className="h-5 w-5 text-[#38BDF8]" />;
  }
}

export function PurchaseDashboard({
  records,
  isLoading,
  loadError,
  isAuthenticated,
  onRemoveRecord,
  onOpenClaimModal,
  onScrollToScanner,
  onOpenAuth,
}: PurchaseDashboardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | DeadlineStatus>("ALL");
  const [sortBy, setSortBy] = useState<"recent" | "price_desc" | "date_desc">("recent");

  const stats = useMemo(() => {
    const totalPurchases = records.length;
    const activeWarranties = records.filter(
      (r) =>
        r.deadlines.warrantyStatus === "Active" ||
        r.deadlines.warrantyStatus === "Expiring Soon"
    ).length;
    const upcomingReturns = records.filter(
      (r) =>
        r.deadlines.returnStatus === "Active" ||
        r.deadlines.returnStatus === "Expiring Soon"
    ).length;

    const totalsByCurrency = new Map<string, number>();
    for (const r of records) {
      if (r.extraction.purchasePrice !== null) {
        const curr = (r.extraction.currency || "UNSPECIFIED").toUpperCase();
        totalsByCurrency.set(
          curr,
          (totalsByCurrency.get(curr) || 0) + r.extraction.purchasePrice
        );
      }
    }

    let totalValueDisplay = "—";
    if (records.length > 0) {
      if (totalsByCurrency.size === 0) {
        totalValueDisplay = "Unknown";
      } else if (totalsByCurrency.size === 1) {
        const [curr, sum] = Array.from(totalsByCurrency.entries())[0];
        totalValueDisplay = formatCurrency(
          sum,
          curr === "UNSPECIFIED" ? null : curr
        );
      } else {
        totalValueDisplay = Array.from(totalsByCurrency.entries())
          .map(([curr, sum]) =>
            formatCurrency(sum, curr === "UNSPECIFIED" ? null : curr)
          )
          .join(" + ");
      }
    }

    return {
      totalPurchases,
      totalValueDisplay,
      activeWarranties,
      upcomingReturns,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => {
        if (statusFilter !== "ALL" && r.deadlines.overallStatus !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          (r.extraction.storeName || "").toLowerCase().includes(q) ||
          (r.extraction.productName || "").toLowerCase().includes(q) ||
          (r.extraction.receiptNumber || "").toLowerCase().includes(q) ||
          r.fileName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "price_desc") {
          return (b.extraction.purchasePrice ?? -1) - (a.extraction.purchasePrice ?? -1);
        }
        if (sortBy === "date_desc") {
          return (b.extraction.purchaseDate || "").localeCompare(
            a.extraction.purchaseDate || ""
          );
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [records, searchQuery, statusFilter, sortBy]);

  return (
    <section id="dashboard" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Purchase Protection Vault
          </h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Persistent purchase records, return deadlines, and warranty coverage monitored daily.
          </p>
        </div>

        {!isAuthenticated && (
          <Button variant="default" size="sm" onClick={onOpenAuth}>
            <LogIn className="h-4 w-4" />
            Sign In to Sync Vault
          </Button>
        )}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="glass-panel p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
            Total Purchases
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">
            {stats.totalPurchases}
          </p>
        </Card>

        <Card className="glass-panel p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
            Protected Value
          </p>
          <p className="mt-2 truncate text-2xl font-extrabold text-[#38BDF8]">
            {stats.totalValueDisplay}
          </p>
        </Card>

        <Card className="glass-panel p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
            Active Warranties
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#34D399]">
            {stats.activeWarranties}
          </p>
        </Card>

        <Card className="glass-panel p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
            Upcoming Return Deadlines
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#FB7185]">
            {stats.upcomingReturns}
          </p>
        </Card>
      </div>

      {/* Search, Filter & Sort Controls */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#94A3B8]/60" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search store, product, or receipt #..."
            className="pl-10"
          />
        </div>

        <Select
          className="w-full sm:w-48"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "ALL" | DeadlineStatus)
          }
        >
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Expiring Soon">Expiring Soon</option>
          <option value="Expired">Expired</option>
          <option value="Information Missing">Information Missing</option>
        </Select>

        <Select
          className="w-full sm:w-48"
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as "recent" | "price_desc" | "date_desc")
          }
        >
          <option value="recent">Recently Saved</option>
          <option value="date_desc">Purchase Date (Newest)</option>
          <option value="price_desc">Amount (Highest)</option>
        </Select>
      </div>

      {loadError && (
        <div className="mt-5 rounded-2xl border border-[#FBBF24]/35 bg-[#FBBF24]/10 p-4 text-xs text-[#FBBF24]">
          {loadError}
        </div>
      )}

      {/* Purchase Cards Grid */}
      {isLoading ? (
        <Card className="mt-6 flex items-center justify-center p-12 text-sm text-[#94A3B8]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#38BDF8]" />
          Loading your protected purchases...
        </Card>
      ) : filteredRecords.length === 0 ? (
        <Card className="mt-6 border-dashed border-[#94A3B8]/25 bg-[#131C31]/45 p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#38BDF8]/25 bg-[#38BDF8]/10 text-[#38BDF8]">
            <Receipt className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-[#F8FAFC]">
            {records.length === 0
              ? isAuthenticated
                ? "Your Purchase Protection Vault is empty"
                : "Sign in to persist purchases & enable daily email reminders"
              : "No purchases match your search or filter"}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#94A3B8]">
            {records.length === 0
              ? "Scan a receipt above to extract purchase details, calculate return & warranty deadlines, and store it securely."
              : "Try clearing your search query or switching the status filter."}
          </p>
          {records.length === 0 && (
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {!isAuthenticated && (
                <Button variant="outline" onClick={onOpenAuth}>
                  <LogIn className="h-4 w-4" />
                  Sign In / Create Account
                </Button>
              )}
              <Button variant="coral" onClick={onScrollToScanner}>
                Scan Your First Receipt
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredRecords.map((record) => (
            <Card
              key={record.id}
              className="glass-panel glass-panel-glow flex flex-col justify-between transition-all duration-200 hover:-translate-y-1"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#38BDF8]/20 bg-[#0B1120]">
                      <CategoryIcon category={record.category} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                        {record.extraction.storeName || "Unknown Store"}
                      </p>
                      <h3 className="truncate text-base font-extrabold text-[#F8FAFC]">
                        {record.extraction.productName || record.fileName}
                      </h3>
                    </div>
                  </div>
                  <StatusBadge status={record.deadlines.overallStatus} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#94A3B8]/10 bg-[#0B1120]/75 p-3.5 text-xs">
                  <div>
                    <span className="text-[#94A3B8]">Purchase Date</span>
                    <p className="mt-0.5 flex items-center gap-1 font-bold text-[#F8FAFC]">
                      <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
                      {formatDateDisplay(record.extraction.purchaseDate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#94A3B8]">Amount</span>
                    <p className="mt-0.5 font-extrabold text-[#F8FAFC]">
                      {formatCurrency(
                        record.extraction.purchasePrice,
                        record.extraction.currency
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#94A3B8]">Return Deadline</span>
                    <p className="mt-0.5 font-bold text-[#F8FAFC]">
                      {record.deadlines.returnDeadline
                        ? `${formatDateDisplay(record.deadlines.returnDeadline)}${
                            record.deadlines.returnIsEstimate ? " (Est.)" : ""
                          }`
                        : "Unknown"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#94A3B8]">Warranty</span>
                    <p className="mt-0.5 flex items-center gap-1 font-bold text-[#F8FAFC]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#FB7185]" />
                      {record.deadlines.warrantyStatus}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <Button
                    variant="soft"
                    size="sm"
                    className="flex-1"
                    onClick={() => onOpenClaimModal(record)}
                  >
                    <Mail className="h-4 w-4" />
                    Draft Claim / Return
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onRemoveRecord(record.id)}
                    aria-label="Delete purchase"
                  >
                    <Trash2 className="h-4 w-4 text-[#FB7185]" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
