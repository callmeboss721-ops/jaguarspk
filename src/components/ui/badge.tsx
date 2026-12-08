import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "relative inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.2)] transition-[color,background-color,border-color,box-shadow] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 [&_svg]:pointer-events-none [&_svg]:size-3",
  {
    variants: {
      variant: {
        default:
          "border-[#5cf29f]/45 bg-gradient-to-b from-[#133b2a] to-[#081d14] text-[#9affca] shadow-[inset_0_1px_0_rgb(134_239_172/0.3),0_4px_10px_-4px_rgb(16_185_129/0.45)]",
        soft:
          "border-primary/35 bg-gradient-to-b from-primary/22 to-primary/10 text-primary",
        gold:
          "border-[#d8b75e]/55 bg-gradient-to-b from-[#2b2314] to-[#141009] text-[#f8df97] shadow-[inset_0_1px_0_rgb(255_232_170/0.25),0_4px_10px_-4px_rgb(216_183_94/0.35)]",
        secondary:
          "border-border/75 bg-secondary/90 text-secondary-foreground",
        destructive:
          "border-[#fb7185]/45 bg-gradient-to-b from-[#4f141d] to-[#28080d] text-[#ffd4d9] shadow-[inset_0_1px_0_rgb(255_200_205/0.22),0_4px_10px_-4px_rgb(244_63_94/0.4)]",
        outline:
          "border-border text-foreground [a&]:hover:border-primary/35 [a&]:hover:bg-primary/10",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span";

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
