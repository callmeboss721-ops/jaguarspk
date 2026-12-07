import { Delete, RotateCcw } from "lucide-react";
import { playSfx, unlockSfx } from "@/lib/sfx";

export interface FintechAmountKeypadProps {
  /** Optional base DOM id (generates `${id}-key-1`, `${id}-clear`, etc.). */
  id?: string;
  /** Current raw numeric string value (e.g. "1250" or ""). */
  value: string;
  onChange: (nextValue: string) => void;
  /** Optional caption shown above the tabular-nums hero readout. */
  label?: string;
  /** Optional maximum or target amount for 1-tap full fill ("เต็มยอด"). */
  targetAmount?: number;
  targetLabel?: string;
  /** Maximum integer value allowed (defaults to 1,000,000). */
  max?: number;
  className?: string;
}

const PRESET_ADDS = [100, 500, 1000] as const;
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0"] as const;

export function FintechAmountKeypad({
  id,
  value,
  onChange,
  label = "ระบุยอดเงิน (บาท)",
  targetAmount,
  targetLabel = "เต็มยอด",
  max = 1_000_000,
  className = "",
}: FintechAmountKeypadProps) {
  const numeric = Math.max(0, Math.floor(Number(value) || 0));

  const applyNum = (n: number) => {
    const clamped = Math.min(max, Math.max(0, Math.floor(n)));
    onChange(clamped > 0 ? String(clamped) : "");
  };

  const tapDigit = (d: string) => {
    unlockSfx();
    playSfx("tap");
    const clean = numeric === 0 ? "" : String(numeric);
    const nextStr = `${clean}${d}`;
    const parsed = Number(nextStr);
    if (!Number.isFinite(parsed)) return;
    applyNum(parsed);
  };

  const tapBackspace = () => {
    unlockSfx();
    playSfx("tap");
    const clean = numeric === 0 ? "" : String(numeric);
    if (clean.length <= 1) {
      onChange("");
      return;
    }
    onChange(clean.slice(0, -1));
  };

  const tapClear = () => {
    unlockSfx();
    playSfx("tap");
    onChange("");
  };

  const tapAddPreset = (delta: number) => {
    unlockSfx();
    playSfx("tap");
    applyNum(numeric + delta);
  };

  return (
    <div
      id={id}
      className={`grid gap-2.5 rounded-[20px] border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5 shadow-[var(--fy-shadow)] ${className}`}
      data-slot="fintech-keypad"
    >
      {/* Hero Tabular Amount Readout (Ref 752 / 749) */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2.5">
        <div className="min-w-0">
          <span className="block text-[11px] font-semibold text-[var(--fy-fg-m)]">
            {label}
          </span>
          <span className="block font-mono text-2xl font-extrabold tracking-tight tabular-nums text-[var(--fy-fg)] sm:text-3xl">
            ฿{numeric.toLocaleString("th-TH")}
          </span>
        </div>
        {numeric > 0 && (
          <button
            type="button"
            id={id ? `${id}-clear` : undefined}
            onClick={tapClear}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 text-xs font-semibold text-[var(--fy-fg-m)] transition hover:border-[var(--fintech-cobalt)]/40 hover:text-[var(--fy-fg)] active:scale-95"
            aria-label="ล้างยอดเป็นศูนย์"
          >
            <RotateCcw size={13} /> ล้าง
          </button>
        )}
      </div>

      {/* Quick Preset Pills (+100 / +500 / +1,000 / Target Full) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESET_ADDS.map((delta) => (
          <button
            key={delta}
            type="button"
            id={id ? `${id}-add-${delta}` : undefined}
            onClick={() => tapAddPreset(delta)}
            className="min-h-[36px] flex-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 font-mono text-xs font-bold tabular-nums text-[var(--fy-fg)] transition hover:border-[var(--fintech-cobalt)]/45 hover:bg-[var(--fintech-cobalt)]/10 hover:text-[var(--fintech-cobalt)] active:scale-95"
          >
            +฿{delta.toLocaleString("th-TH")}
          </button>
        ))}
        {typeof targetAmount === "number" && targetAmount > 0 && (
          <button
            type="button"
            id={id ? `${id}-target` : undefined}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              applyNum(targetAmount);
            }}
            className="min-h-[36px] rounded-xl bg-[var(--fintech-cobalt)] px-3 text-xs font-bold whitespace-nowrap text-white shadow-xs transition hover:brightness-110 active:scale-95"
          >
            {targetLabel} ฿{Math.round(targetAmount).toLocaleString("th-TH")}
          </button>
        )}
      </div>

      {/* 3x4 Tactile 48px Keypad Grid */}
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="แป้นกดตัวเลข">
        {DIGITS.map((d) => (
          <button
            key={d}
            type="button"
            id={id ? `${id}-key-${d}` : undefined}
            onClick={() => tapDigit(d)}
            className="flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] font-mono text-lg font-bold tabular-nums text-[var(--fy-fg)] transition hover:border-[var(--fintech-cobalt)]/45 hover:bg-[var(--fintech-cobalt)]/12 hover:text-[var(--fintech-cobalt)] active:scale-95"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          id={id ? `${id}-del` : undefined}
          onClick={tapBackspace}
          aria-label="ลบตัวเลขหลักสุดท้าย"
          className="flex min-h-[48px] items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 transition hover:border-rose-500/45 hover:bg-rose-500/18 active:scale-95 dark:text-rose-300"
        >
          <Delete size={19} />
        </button>
      </div>
    </div>
  );
}
