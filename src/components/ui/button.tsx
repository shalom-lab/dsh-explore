import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import { clsx } from "clsx";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none focus-visible:ring-2 focus-visible:ring-teal-500",
  {
    variants: {
      variant: {
        default: "bg-[var(--accent)] text-white hover:brightness-95",
        outline:
          "border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--soft)]",
        ghost: "hover:bg-[var(--soft)]",
      },
      size: { default: "h-9 px-3", sm: "h-8 px-2.5", icon: "size-9" },
    },
    defaultVariants: { variant: "outline", size: "default" },
  },
);
export function Button({
  asChild = false,
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof styles> & { asChild?: boolean }) {
  const C = asChild ? Slot : "button";
  return (
    <C
      className={twMerge(clsx(styles({ variant, size }), className))}
      {...props}
    />
  );
}
