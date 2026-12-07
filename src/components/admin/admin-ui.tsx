import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2, Search, type LucideIcon } from "lucide-react";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const ADMIN_CARD =
  "relative overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(180deg,#141b18,#0d1210)] shadow-[0_24px_60px_-38px_rgb(0_0_0/0.95)]";

export function formatBaht(n: number) {
  return `฿${Math.round(n).toLocaleString("th-TH")}`;
}

export function formatNumber(n: number) {
  return Math.round(n).toLocaleString("th-TH");
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(d);
}

export function formatTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(d);
}

export function relativeTime(iso: string | null | undefined) {
  if (!iso) return "ยังไม่มีข้อมูล";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "เมื่อสักครู่";
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ชั่วโมงที่แล้ว`;
  const day = Math.floor(hr / 24);
  return `${day} วันที่แล้ว`;
}

export function AdminCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`${ADMIN_CARD} ${className}`}>{children}</section>;
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="kicker">{kicker}</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  emerald: { ring: "border-emerald-400/25", text: "text-em-hi", glow: "from-emerald-500/20", icon: "bg-emerald-500/15 text-em-hi" },
  gold: { ring: "border-amber-400/25", text: "text-gold", glow: "from-amber-400/15", icon: "bg-amber-400/15 text-gold" },
  sky: { ring: "border-sky-400/25", text: "text-sky-300", glow: "from-sky-500/15", icon: "bg-sky-500/15 text-sky-300" },
  rose: { ring: "border-rose-400/25", text: "text-rose-300", glow: "from-rose-500/15", icon: "bg-rose-500/15 text-rose-300" },
  violet: { ring: "border-violet-400/25", text: "text-violet-300", glow: "from-violet-500/15", icon: "bg-violet-500/15 text-violet-300" },
} as const;

export type Tone = keyof typeof TONES;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "emerald",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  const t = TONES[tone];
  return (
    <div className={`${ADMIN_CARD} ${t.ring} p-3.5`}>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-6 -top-8 size-24 rounded-full bg-gradient-to-br ${t.glow} to-transparent blur-xl`}
      />
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
          <p className={`mt-1 truncate font-display text-xl font-extrabold tabular-nums sm:text-2xl ${t.text}`}>{value}</p>
          {hint && <p className="mt-0.5 truncate text-[11px] text-muted">{hint}</p>}
        </div>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${t.icon}`}>
          <Icon size={17} />
        </span>
      </div>
    </div>
  );
}

const PILL_TONES = {
  emerald: "bg-emerald-500/15 text-em-hi border-emerald-400/25",
  gold: "bg-amber-400/15 text-gold border-amber-400/25",
  sky: "bg-sky-500/15 text-sky-300 border-sky-400/25",
  rose: "bg-rose-500/15 text-rose-300 border-rose-400/25",
  slate: "bg-white/5 text-muted border-white/10",
  violet: "bg-violet-500/15 text-violet-300 border-violet-400/25",
} as const;

export function Pill({ tone = "slate", children }: { tone?: keyof typeof PILL_TONES; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${PILL_TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
      <Loader2 size={18} className="animate-spin" />
      {label ?? "กำลังโหลดข้อมูล..."}
    </div>
  );
}

export function InlineError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-200"
    >
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ title, hint, icon: Icon = Inbox }: { title: string; hint?: string; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-2xl bg-white/5 text-muted">
        <Icon size={20} />
      </span>
      <p className="font-display text-sm font-bold text-ink">{title}</p>
      {hint && <p className="max-w-sm text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block min-w-0 flex-1 sm:max-w-xs">
      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[44px] w-full rounded-xl border border-white/10 bg-black/25 pl-9 pr-3 text-base text-ink placeholder:text-muted focus:border-emerald-400/50 focus:outline-none sm:text-sm"
      />
    </label>
  );
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              onChange(o.id);
            }}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95 ${
              on
                ? "border-emerald-400/50 bg-emerald-500/20 text-em-hi"
                : "border-white/10 bg-white/5 text-muted hover:text-ink"
            }`}
          >
            {o.label}
            {typeof o.count === "number" && (
              <span className={`rounded-full px-1.5 text-[10px] font-black ${on ? "bg-emerald-400 text-emerald-950" : "bg-white/10"}`}>
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function BarChart({
  data,
  formatValue,
  accent = "emerald",
  height = 132,
}: {
  data: { label: string; value: number; hint?: string }[];
  formatValue?: (n: number) => string;
  accent?: "emerald" | "sky" | "gold";
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const bar =
    accent === "sky"
      ? "from-sky-500 to-cyan-400"
      : accent === "gold"
        ? "from-amber-500 to-yellow-400"
        : "from-emerald-600 to-emerald-400";
  if (total === 0) {
    return (
      <div className="flex w-full items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-muted" style={{ height }}>
        ยังไม่มีข้อมูลในช่วงนี้
      </div>
    );
  }
  return (
    <div className="w-full">
      <div className="flex items-end gap-1" style={{ height }}>
        {data.map((d, i) => {
          const pct = d.value > 0 ? Math.max(4, Math.round((d.value / max) * 100)) : 2;
          return (
            <div key={`${d.label}-${i}`} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              <span className="mb-1 text-center font-mono text-[9px] font-bold text-muted opacity-0 transition group-hover:opacity-100">
                {formatValue ? formatValue(d.value) : d.value}
              </span>
              <div
                title={`${d.hint ?? d.label}: ${formatValue ? formatValue(d.value) : d.value}`}
                className={`w-full rounded-t-md bg-gradient-to-t ${bar} ${d.value > 0 ? "opacity-90" : "opacity-20"} transition group-hover:opacity-100`}
                style={{ height: `${pct}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1">
        {data.map((d, i) => (
          <span key={`${d.label}-label-${i}`} className="min-w-0 flex-1 truncate text-center text-[9px] text-muted">
            {i % 2 === 0 || data.length <= 7 ? d.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TrendChart({
  data,
  formatValue,
  height = 132,
}: {
  data: { label: string; value: number; hint?: string }[];
  formatValue?: (n: number) => string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) {
    return (
      <div
        className="flex w-full items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-muted"
        style={{ height }}
      >
        ยังไม่มีข้อมูลในช่วงนี้
      </div>
    );
  }
  const W = 320;
  const H = 120;
  const padX = 6;
  const padY = 10;
  const step = data.length > 1 ? (W - padX * 2) / (data.length - 1) : 0;
  const points = data.map((d, i) => ({
    x: padX + i * step,
    y: H - padY - (d.value / max) * (H - padY * 2),
    d,
  }));
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L${last.x.toFixed(1)},${H - padY} L${first.x.toFixed(1)},${H - padY} Z`;
  const colW = (W - padX * 2) / data.length;
  const fmt = (n: number) => (formatValue ? formatValue(n) : String(n));

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`แนวโน้มจำนวนออเดอร์ ${data.length} วัน`}
        className="w-full overflow-visible"
        style={{ height }}
      >
        <defs>
          <linearGradient id="jg-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={padX} y1={padY} x2={W - padX} y2={padY} stroke="rgb(255 255 255 / 0.05)" strokeDasharray="3 4" />
        <line x1={padX} y1={H / 2} x2={W - padX} y2={H / 2} stroke="rgb(255 255 255 / 0.05)" strokeDasharray="3 4" />
        <line x1={padX} y1={H - padY} x2={W - padX} y2={H - padY} stroke="rgb(255 255 255 / 0.08)" />
        <path d={area} fill="url(#jg-trend-fill)" />
        <path
          d={line}
          fill="none"
          stroke="#34d399"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {points.map((p, i) => (
          <g key={`${p.d.label}-${i}`}>
            <title>{`${p.d.hint ?? p.d.label}: ${fmt(p.d.value)}`}</title>
            <rect x={p.x - colW / 2} y={0} width={colW} height={H} fill="transparent" />
          </g>
        ))}
      </svg>
      <div className="mt-1 flex gap-0.5">
        {data.map((d, i) => (
          <span key={`${d.label}-x-${i}`} className="min-w-0 flex-1 truncate text-center text-[9px] text-muted">
            {i % 2 === 0 || data.length <= 7 ? d.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBars({
  data,
  formatValue,
}: {
  data: { label: string; value: number; sub?: string }[];
  formatValue?: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="grid gap-2.5">
      {data.map((d, i) => (
        <li key={`${d.label}-${i}`} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="min-w-0 truncate font-semibold text-ink">{d.label}</span>
            <span className="shrink-0 font-mono text-[11px] text-muted">
              {formatValue ? formatValue(d.value) : d.value}
              {d.sub ? ` · ${d.sub}` : ""}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400"
              style={{ width: `${Math.max(3, Math.round((d.value / max) * 100))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/5 py-1.5 text-xs last:border-0">
      <span className="text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-semibold text-ink">{value}</span>
    </div>
  );
}

export function StatusDot({ on, tone = "emerald" }: { on: boolean; tone?: "emerald" | "gold" | "rose" }) {
  const cls = !on
    ? "bg-slate-500 shadow-none"
    : tone === "rose"
      ? "bg-rose-400 shadow-[0_0_0_3px_rgb(251_113_133/0.18)]"
      : tone === "gold"
        ? "bg-amber-400 shadow-[0_0_0_3px_rgb(251_191_36/0.18)]"
        : "bg-emerald-400 shadow-[0_0_0_3px_rgb(52_211_153/0.18)]";
  return <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${cls}`} />;
}
