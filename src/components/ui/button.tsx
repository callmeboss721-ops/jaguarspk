import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/45 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 before:pointer-events-none before:absolute before:inset-x-1.5 before:top-0.5 before:h-[42%] before:rounded-full before:bg-gradient-to-b before:from-white/25 before:to-transparent",
  {
    variants: {
      variant: {
        default:
          "border border-[#76f5ad]/60 bg-gradient-to-b from-[#49e88f] via-[#10b981] to-[#05875a] text-[#03140b] shadow-[inset_0_1px_0_rgb(255_255_255/0.55),inset_0_-2px_0_rgb(0_0_0/0.25),0_8px_20px_-6px_rgb(16_185_129/0.6)] hover:brightness-105 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.65),0_10px_24px_-6px_rgb(16_185_129/0.72)]",
        gold:
          "border border-[#d8b75e]/75 bg-gradient-to-b from-[#2b2416] via-[#17130c] to-[#0d0b07] text-[#f7e5b0] shadow-[inset_0_1px_0_rgb(255_236_179/0.35),inset_0_-1px_0_rgb(216_183_94/0.25),0_8px_20px_-6px_rgb(216_183_94/0.4)] hover:border-[#ebd082] hover:brightness-110",
        soft:
          "border border-[#2dd488]/40 bg-gradient-to-b from-[#113124] via-[#0a2118] to-[#061610] text-[#7bf2b8] shadow-[inset_0_1px_0_rgb(110_231_183/0.25),0_6px_16px_-6px_rgb(0_166_81/0.35)] hover:border-[#3fd68a]/65 hover:brightness-110",
        destructive:
          "border border-[#fb7185]/45 bg-gradient-to-b from-[#5e1620] via-[#3a0c13] to-[#23060b] text-[#ffe4e7] shadow-[inset_0_1px_0_rgb(255_200_205/0.25),0_8px_18px_-6px_rgb(244_63_94/0.48)] hover:border-[#fda4af]/65 hover:brightness-110 focus-visible:ring-destructive/35",
        outline:
          "border border-border/90 bg-background/85 text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_4px_12px_-6px_rgb(0_0_0/0.4)] hover:border-primary/45 hover:bg-primary/10 hover:text-foreground",
        secondary:
          "border border-border/75 bg-secondary/90 text-secondary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_4px_12px_-6px_rgb(0_0_0/0.35)] hover:border-primary/35 hover:brightness-105",
        ghost:
          "before:hidden text-foreground hover:bg-primary/12 hover:text-foreground active:bg-primary/18",
        link: "before:hidden text-primary underline-offset-4 hover:underline active:scale-100",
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
