import { Check } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface StepItem {
  id: string;
  label: string;
  sub?: string;
  icon?: LucideIcon;
}

/**
 * NameThatUI Steps (`<ol>` + `aria-current="step"`):
 *  - Semantic `<ol>` where completed, current, and upcoming states are derived
 *    from a single zero-based `activeStep` index (if `activeStep >= items.length`, all are completed).
 *  - Completed stages swap their 1-based number for a checkmark (`✓`).
 *  - Only the single active stage carries `aria-current="step"`.
 *  - StepConnector is tinted behind the active stage and muted ahead.
 */
export function Steps({
  items,
  activeStep,
  orientation = "horizontal",
  className = "",
  id,
}: {
  items: StepItem[];
  /** Zero-based index of the current stage. Pass `items.length` when all stages are complete. */
  activeStep: number;
  orientation?: "horizontal" | "vertical";
  className?: string;
  id?: string;
}) {
  if (orientation === "vertical") {
    return (
      <ol id={id} className={`grid gap-0 ${className}`} aria-label="ขั้นตอนสถานะ">
        {items.map((step, idx) => {
          const completed = idx < activeStep;
          const current = idx === activeStep;
          const isLast = idx === items.length - 1;
          const Icon = step.icon;

          return (
            <li
              key={step.id}
              aria-current={current ? "step" : undefined}
              className="relative flex items-start gap-3.5 pb-5 last:pb-0"
            >
              {/* Connector rail */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[17px] top-9 bottom-0 w-0.5 transition-colors ${
                    completed ? "bg-emerald-400 shadow-[0_0_8px_rgb(52_211_153/0.6)]" : "bg-white/15"
                  }`}
                />
              )}

              {/* Circular Step Indicator */}
              <span
                aria-hidden="true"
                className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-full border-2 font-mono text-xs font-black transition ${
                  completed
                    ? "border-emerald-400 bg-emerald-500 text-[#042111] shadow-[0_0_12px_rgb(16_185_129/0.5)]"
                    : current
                      ? "border-amber-300 bg-amber-400/20 text-amber-200 ring-4 ring-amber-400/15"
                      : "border-white/15 bg-black/50 text-white/45"
                }`}
              >
                {completed ? <Check size={16} strokeWidth={3} /> : Icon ? <Icon size={16} /> : idx + 1}
              </span>

              {/* Step Label & Subtitle */}
              <div className="min-w-0 pt-0.5">
                <p
                  className={`font-display text-sm font-extrabold ${
                    completed ? "text-emerald-300" : current ? "text-amber-300" : "text-white/50"
                  }`}
                >
                  <span className="sr-only">ขั้นตอนที่ {idx + 1}: </span>
                  {step.label}
                </p>
                {step.sub && (
                  <p className={`mt-0.5 text-xs ${current ? "text-white/85" : "text-white/50"}`}>{step.sub}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  // Horizontal wizard steps
  return (
    <ol
      id={id}
      className={`flex w-full items-start justify-between gap-1 ${className}`}
      aria-label="ขั้นตอนการทำรายการ"
    >
      {items.map((step, idx) => {
        const completed = idx < activeStep;
        const current = idx === activeStep;
        const isLast = idx === items.length - 1;

        return (
          <li
            key={step.id}
            aria-current={current ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center text-center"
          >
            {/* Horizontal StepConnector to next stage */}
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute left-[calc(50%+16px)] right-[calc(-50%+16px)] top-3.5 h-0.5 transition-colors ${
                  completed ? "bg-emerald-400" : "bg-white/15"
                }`}
              />
            )}

            <span
              aria-hidden="true"
              className={`relative z-10 grid size-7 place-items-center rounded-full border-2 font-mono text-[11px] font-black transition ${
                completed
                  ? "border-emerald-400 bg-emerald-500 text-[#042111]"
                  : current
                    ? "border-amber-300 bg-amber-400/20 text-amber-200 ring-3 ring-amber-400/20"
                    : "border-white/15 bg-black/50 text-white/45"
              }`}
            >
              {completed ? <Check size={13} strokeWidth={3} /> : idx + 1}
            </span>

            <span
              className={`mt-1.5 line-clamp-1 text-[11px] font-bold ${
                completed ? "text-emerald-300" : current ? "text-amber-200" : "text-white/45"
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
