import { DATE_PRESETS, GRANULARITIES } from "@/lib/date-range";
import { BRANCHES, ECO_CATEGORIES, useEcosystemFilter, type EcoCategory } from "@/lib/ecosystem-filter";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { playSfx, unlockSfx } from "@/lib/sfx";

export function EcosystemFilterBar({
  employees = [],
  showEmployee = false,
  showCategory = false,
  showBranch = true,
  showGranularity = true,
}: {
  employees?: string[];
  showEmployee?: boolean;
  showCategory?: boolean;
  showBranch?: boolean;
  showGranularity?: boolean;
}) {
  const f = useEcosystemFilter();

  return (
    <section
      className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-3.5"
      aria-label="ตัวกรองช่วงวันที่"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <BadgeIcon name="ui-calendar" size="xs" />
          <span className="text-xs font-extrabold text-white">ตัวกรองช่วงวันที่ (ใช้ร่วมทุกหน้า)</span>
          <span className="rounded-full border border-[#FFC400]/30 bg-[#FFC400]/10 px-2 py-0.5 text-[11px] font-bold text-[#FFC400]">
            {f.range.label}
          </span>
        </div>
        {showGranularity && (
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#060B08] p-1">
            {GRANULARITIES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  f.set({ granularity: g.id });
                }}
                className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                  f.granularity === g.id
                    ? "bg-[#A6FF00] text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {DATE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            id={`eco-range-${p.id}`}
            onClick={() => {
              unlockSfx();
              playSfx("filter");
              f.set({ preset: p.id });
            }}
            className={`min-h-[38px] rounded-xl border px-3 text-xs font-extrabold whitespace-nowrap transition ${
              f.preset === p.id
                ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                : "border-white/10 bg-[#111D16] text-[#94A3B8] hover:border-[#00A651]/40 hover:text-white"
            }`}
          >
            {p.label}
          </button>
        ))}

        {f.preset === "custom" && (
          <div className="flex flex-wrap items-center gap-1.5 pl-1">
            <input
              type="date"
              aria-label="วันที่เริ่มต้น"
              value={f.from ?? f.range.fromDate}
              onChange={(e) => f.set({ from: e.target.value || null })}
              className="min-h-[38px] rounded-xl border border-[#00A651]/40 bg-[#060B08] px-2.5 text-xs font-bold text-white"
            />
            <span className="text-xs text-[#94A3B8]">ถึง</span>
            <input
              type="date"
              aria-label="วันที่สิ้นสุด"
              value={f.to ?? f.range.toDate}
              onChange={(e) => f.set({ to: e.target.value || null })}
              className="min-h-[38px] rounded-xl border border-[#00A651]/40 bg-[#060B08] px-2.5 text-xs font-bold text-white"
            />
          </div>
        )}
      </div>

      {(showEmployee || showCategory || showBranch) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/8 pt-2.5">
          {showEmployee && (
            <label className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
              <span>พนักงาน:</span>
              <select
                value={f.employee}
                onChange={(e) => {
                  unlockSfx();
                  playSfx("filter");
                  f.set({ employee: e.target.value });
                }}
                className="min-h-[36px] rounded-xl border border-white/12 bg-[#111D16] px-2.5 text-xs font-bold text-white"
              >
                <option value="all">ทุกคน</option>
                {employees.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {showCategory && (
            <label className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
              <span>หมวด:</span>
              <select
                value={f.category}
                onChange={(e) => {
                  unlockSfx();
                  playSfx("filter");
                  f.set({ category: e.target.value as EcoCategory });
                }}
                className="min-h-[36px] rounded-xl border border-white/12 bg-[#111D16] px-2.5 text-xs font-bold text-white"
              >
                {ECO_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {showBranch && (
            <label className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
              <span>สาขา:</span>
              <select
                value={f.branch}
                onChange={(e) => f.set({ branch: e.target.value as "main" })}
                className="min-h-[36px] rounded-xl border border-white/12 bg-[#111D16] px-2.5 text-xs font-bold text-white"
              >
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </section>
  );
}
