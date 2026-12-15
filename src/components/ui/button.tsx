import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1120] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#38BDF8] text-[#0B1120] shadow-md shadow-[#38BDF8]/15 hover:bg-[#5ccbfa] hover:-translate-y-0.5 active:translate-y-0",
        coral:
          "bg-gradient-to-r from-[#6366F1] to-[#38BDF8] text-white font-semibold shadow-lg shadow-[#6366F1]/25 hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0",
        outline:
          "border border-[#94A3B8]/25 bg-[#131C31]/80 text-[#F8FAFC] hover:bg-[#1E293B] hover:border-[#38BDF8]/45",
        ghost: "text-[#94A3B8] hover:bg-[#131C31] hover:text-[#F8FAFC]",
        soft: "bg-[#38BDF8]/12 text-[#38BDF8] border border-[#38BDF8]/25 hover:bg-[#38BDF8]/20",
        destructive:
          "bg-[#FB7185]/12 text-[#FB7185] hover:bg-[#FB7185]/20 border border-[#FB7185]/30",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-2xl px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
