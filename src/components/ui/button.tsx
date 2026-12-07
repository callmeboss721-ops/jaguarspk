import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/45 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_6px_16px_-6px_color-mix(in_srgb,var(--color-primary)_55%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-primary)_88%,#ffffff)] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_10px_22px_-8px_color-mix(in_srgb,var(--color-primary)_68%,transparent)] active:bg-[color-mix(in_oklab,var(--color-primary)_88%,#000000)]",
        gold:
          "border border-gold/45 bg-gold text-scan-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_6px_16px_-6px_rgb(216_183_94/0.45)] hover:bg-[color-mix(in_oklab,var(--color-gold)_88%,#ffffff)] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.55),0_10px_22px_-8px_rgb(216_183_94/0.6)] active:bg-[color-mix(in_oklab,var(--color-gold)_88%,#000000)]",
        soft:
          "border border-primary/25 bg-primary/12 text-primary shadow-xs hover:border-primary/40 hover:bg-primary/20 active:bg-primary/26",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_6px_16px_-6px_color-mix(in_srgb,var(--color-destructive)_50%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-destructive)_88%,#ffffff)] focus-visible:ring-destructive/35 active:bg-[color-mix(in_oklab,var(--color-destructive)_88%,#000000)]",
        outline:
          "border border-border bg-background text-foreground shadow-xs hover:border-primary/35 hover:bg-primary/10 hover:text-foreground active:bg-primary/16",
        secondary:
          "border border-border/60 bg-secondary text-secondary-foreground shadow-xs hover:border-primary/25 hover:bg-[color-mix(in_oklab,var(--color-secondary)_88%,var(--color-primary))] active:bg-[color-mix(in_oklab,var(--color-secondary)_80%,var(--color-primary))]",
        ghost:
          "text-foreground hover:bg-primary/12 hover:text-foreground active:bg-primary/18",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 gap-1.5 rounded-lg px-3 text-xs has-[>svg]:px-2.5",
        lg: "h-11 rounded-xl px-6 text-base has-[>svg]:px-4",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
