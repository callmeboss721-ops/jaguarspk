import { BadgeIcon } from "@/components/ui/badge-icon";
import type { BadgeIconName } from "@/lib/badge-icons";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type SubcatChip = { id: string; name: string; icon: BadgeIconName; count: number };

/**
 * Horizontal subcategory filter row ("ทั้งหมด" + one chip per subcat).
 * Renders nothing when the category has no subcats, so callers stay unchanged.
 * Scrolls inside itself — never widens the page on a 390px phone.
 */
export function MenuSubcatChips({
  chips,
  selected,
  onSelect,
  totalCount,
  idPrefix,
  ariaLabel,
  className = "",
}: {
  chips: SubcatChip[];
  selected: string;
  onSelect: (id: string) => void;
  totalCount: number;
  /** e.g. "home-subcat-bottle" → ids "home-subcat-bottle-all", "home-subcat-bottle-<subcatId>" */
  idPrefix: string;
  ariaLabel: string;
  className?: string;
}) {
  if (chips.length === 0) return null;
  const all: SubcatChip & { isAll?: boolean } = { id: "all", name: "ทั้งหมด", icon: "ui-list", count: totalCount };
  return (
    <div
      className={`flex min-w-0 max-w-full gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
      role="tablist"
      aria-label={ariaLabel}
      id={idPrefix}
    >
      {[all, ...chips].map((c) => {
        const on = selected === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={on}
            id={`${idPrefix}-${c.id}`}
            data-subcat={c.id}
            onClick={() => {
              unlockSfx();
              playSfx("filter");
              onSelect(c.id);
            }}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-bold transition active:scale-95 ${
              on
                ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                : "border-[rgba(0,166,81,0.35)] bg-[#0D1F10] text-[#94A3B8] hover:text-white"
            }`}
          >
            <BadgeIcon name={c.icon} size="xs" />
            <span>{c.name}</span>
            <span
              className={`rounded-full px-1.5 font-mono text-[10px] font-black tabular-nums ${
                on ? "bg-[#050816]/15 text-[#050816]" : "bg-[#050816] text-white"
              }`}
            >
              {c.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
