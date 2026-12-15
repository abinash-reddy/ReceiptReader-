import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        active: "bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/30",
        expiring: "bg-[#FBBF24]/15 text-[#FBBF24] border border-[#FBBF24]/30",
        expired: "bg-[#FB7185]/15 text-[#FB7185] border border-[#FB7185]/30",
        missing: "bg-[#94A3B8]/12 text-[#94A3B8] border border-[#94A3B8]/25",
        ocean: "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30",
      },
    },
    defaultVariants: {
      variant: "ocean",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
