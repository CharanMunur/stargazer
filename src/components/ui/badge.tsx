import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider transition-colors focus:outline-none shrink-0",
  {
    variants: {
      variant: {
        default:
          "border border-primary/20 bg-primary/10 text-primary",
        orange:
          "bg-[#fbbf24] text-[#29200b] px-2.5 py-1 font-semibold tracking-wide",
        secondary:
          "border border-border/60 bg-muted/60 text-muted-foreground font-medium text-xs px-2.5",
        destructive:
          "border border-destructive/20 bg-destructive/10 text-destructive",
        outline: "border border-border text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
