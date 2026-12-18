import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "lime" | "gold" | "glass";
type Size = "sm" | "md" | "lg";

interface JaguarButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children?: ReactNode;
}

const sizeClass: Record<Size, string> = {
  sm: "px-4 py-1.5 text-sm",
  md: "px-6 py-2.5 text-base",
  lg: "px-8 py-3.5 text-lg",
};

const variantClass: Record<Variant, string> = {
  lime: "bg-gradient-to-b from-[#C8FF4D] to-[#A6FF00] text-black shadow-[0_4px_20px_rgba(166,255,0,0.35)] hover:shadow-[0_6px_28px_rgba(166,255,0,0.5)]",
  gold: "bg-gradient-to-b from-[#FFE08A] to-[#FFC400] text-black shadow-[0_4px_20px_rgba(255,196,0,0.35)] hover:shadow-[0_6px_28px_rgba(255,196,0,0.5)]",
  glass: "bg-black/40 backdrop-blur-md text-white border border-emerald-400/40 shadow-[0_0_20px_rgba(0,166,81,0.15)] hover:border-emerald-400/70 hover:shadow-[0_0_28px_rgba(0,166,81,0.25)]",
};

export function JaguarButton({
  variant = "lime",
  size = "md",
  className = "",
  children,
  ...props
}: JaguarButtonProps) {
  return (
    <button
      className={`relative inline-flex items-center justify-center font-medium rounded-full transition-all duration-200 active:scale-[0.97] disabled:opacity-50 ${sizeClass[size]} ${variantClass[variant]} ${className}`}
      {...props}
    >
      <span className="relative z-10">{children}</span>
    </button>
  );
}
