import * as React from "react";

import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@ytd/ui/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground border-transparent",
        secondary: "bg-secondary text-secondary-foreground border-transparent",
        destructive:
          "bg-destructive/15 text-destructive border-destructive/30 border-transparent",
        success:
          "border-emerald-500/30 border-transparent bg-emerald-500/15 text-emerald-500",
        warning:
          "border-amber-500/30 border-transparent bg-amber-500/15 text-amber-500",
        outline: "text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
