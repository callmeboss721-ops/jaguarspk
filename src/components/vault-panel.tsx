import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowRightLeft,
  Banknote,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Lock,
  Pencil,
  PiggyBank,
  QrCode,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  SWEEP_DESTINATIONS,
  staffAddProfitSweep,
  staffDeleteProfitSweep,
  staffUpdateProfitSweep,
  staffVaultSummary,
  type ProfitSweepItem,
  type SweepChannel,
  type VaultRange,
  type VaultSummaryData,
} from "@/lib/vault-api";
import {
  FastCashCounter,
  THAI_DENOMS,
  ThaiCashBreakdownStrip,
  ThaiMoneyIcon,
  type DenomCounts,
} from "@/components/ui/thai-cash";
import { JaguarDonutChart } from "@/components/ui/jaguar-donut-chart";
import { FintechAmountKeypad } from "@/components/ui/fintech-keypad";
import {
  BrandPngButton,
  brandCardStyle,
} from "@/components/ui/brand-locked-assets";
import { playSfx, unlockSfx } from "@/lib/sfx";

type Toast = { msg: string; error?: boolean } | null;

const RANGES: { id: VaultRange; label: string }[] = [
  { id: "today", label: "วันนี้" },
  { id: "7d", label: "7 วัน" },
  { id: "30d", label: "30 วัน" },
  { id: "all", label: "สะสมทั้งหมด" },
];

const CHANNELS: {
  id: SweepChannel;
  label: string;
  short: string;
  icon: typeof Building2;
  badgeCls: string;
}[] = [
  {
    id: "bank",
    label: "โอนเข้าบัญชีเก็บ",
    short: "บัญชีธนาคาร",
    icon: Building2,
    badgeCls: "border-[#2A67E8]/35 bg-[#2A67E8]/12 text-[#2A67E8] dark:text-[#93B4FF]",
  },
  {
    id: "promptpay",
    label: "โอนพร้อมเพย์เก็บ",
    short: "พร้อมเพย์",
    icon: QrCode,
    badgeCls: "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-200",
  },
  {
    id: "cash_safe",
    label: "หยอดเซฟเงินสด",
    short: "เซฟเงินสด",
    icon: Banknote,
    badgeCls: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-200",
  },
];

const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

function fmtDateTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

function downloadVaultCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const str = String(v ?? "");
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function StaffVaultPanel({
  token,
  staffName,
  canEdit = true,
  onRequestOwnerUnlock,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  onRequestOwnerUnlock?: () => void;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const [range, setRange] = useState<VaultRange>("30d");
  const [data, setData] = useState<VaultSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Sweep Form State
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<SweepChannel>("bank");
  const [destination, setDestination] = useState<string>(SWEEP_DESTINATIONS[0]);
  const [customDest, setCustomDest] = useState("");
  const [note, setNote] = useState("");
  const [showCashCalc, setShowCashCalc] = useState(false);
  const [showKeypad, setShowKeypad] = useState(true);
  const [denomCounts, setDenomCounts] = useState<DenomCounts>({});

  // Inline Edit State
  const [editing, setEditing] = useState<{
    id: number;
    amount: string;
    channel: SweepChannel;
    destination: string;
    note: string;
  } | null>(null);

  const reqSeqRef = useRef(0);
  const sweepLockRef = useRef(false);

  const load = useCallback(
    async (quiet = false) => {
      const seq = ++reqSeqRef.current;
      if (!quiet) setLoading(true);
      try {
        const res = await staffVaultSummary({ data: { token, range } });
        if (seq !== reqSeqRef.current) return;
        setData(res);
      } catch (e) {
        if (seq !== reqSeqRef.current) return;
        onError(e);
      } finally {
        if (seq === reqSeqRef.current) setLoading(false);
      }
    },
    [token, range, onError],
  );

  useEffect(() => {
    void load();
    return () => {
      reqSeqRef.current += 1;
    };
  }, [load]);

  const availableToSweep = Math.max(0, data?.allTime.unsweptAvailable ?? 0);
  const sweptTotal = data?.allTime.sweptTotal ?? 0;
  const allNetProfit = data?.allTime.netProfit ?? 0;
  const savedPct = allNetProfit > 0 ? Math.min(100, Math.round((sweptTotal / allNetProfit) * 100)) : 0;

  const submitSweep = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || busy || sweepLockRef.current) return;
    unlockSfx();
    const num = Math.round(Number(amount) * 100) / 100;
    if (!(num > 0)) {
      playSfx("error");
      setToast({ msg: "กรุณาระบุจำนวนเงินที่จะตัดโอนเก็บ", error: true });
      return;
    }
    const finalDest = (destination === "__custom__" ? customDest.trim() : destination) || SWEEP_DESTINATIONS[0];
    sweepLockRef.current = true;
    setBusy(true);
    try {
      await staffAddProfitSweep({
        data: {
          token,
          amount: num,
          channel,
          destination: finalDest,
          note: note.trim() || undefined,
          staffLabel: staffName || undefined,
        },
      });
      playSfx("cashier");
      setAmount("");
      setNote("");
      setDenomCounts({});
      setToast({ msg: `ตัดยอดโอนเก็บ ${baht(num)} เข้า "${finalDest}" เรียบร้อย!` });
      await load(true);
    } catch (err) {
      onError(err);
    } finally {
      sweepLockRef.current = false;
      setBusy(false);
    }
  };

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !canEdit || busy || sweepLockRef.current) return;
    unlockSfx();
    const num = Number(editing.amount);
    if (!Number.isFinite(num) || num <= 0) {
      playSfx("error");
      setToast({ msg: "กรุณาระบุจำนวนเงินที่ถูกต้อง (มากกว่า 0 บาท)", error: true });
      return;
    }
    sweepLockRef.current = true;
    setBusy(true);
    try {
      await staffUpdateProfitSweep({
        data: {
          token,
          id: editing.id,
          amount: Math.max(1, num),
          channel: editing.channel,
          destination: editing.destination.trim() || SWEEP_DESTINATIONS[0],
          note: editing.note.trim() || null,
        },
      });
      playSfx("save");
      setEditing(null);
      setToast({ msg: "แก้ไขรายการโอนเก็บแล้ว" });
      await load(true);
    } catch (err) {
      onError(err);
    } finally {
      sweepLockRef.current = false;
      setBusy(false);
    }
  };

  const removeSweep = async (item: ProfitSweepItem) => {
    if (!canEdit || busy || sweepLockRef.current) return;
    if (!confirm(`ลบรายการตัดโอนเก็บ ${baht(item.amount)} (${item.destination}) ?`)) return;
    unlockSfx();
    sweepLockRef.current = true;
    setBusy(true);
    try {
      await staffDeleteProfitSweep({ data: { token, id: item.id } });
      playSfx("remove");
      setToast({ msg: "ลบรายการโอนเก็บแล้ว" });
      await load(true);
    } catch (err) {
      onError(err);
    } finally {
      sweepLockRef.current = false;
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const rows = data?.sweeps ?? [];
    if (!rows.length) return;
    unlockSfx();
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
    downloadVaultCsv(
      `jaguarspk-profit-vault-${day}.csv`,
      ["วันเวลา", "จำนวนเงินโอนเก็บ (บาท)", "ช่องทาง", "บัญชี/กระปุกปลายทาง", "หมายเหตุ", "ผู้ทำรายการ"],
      rows.map((r) => [
        r.at,
        r.amount,
        CHANNELS.find((c) => c.id === r.channel)?.short ?? r.channel,
        r.destination,
        r.note ?? "",
        r.staffLabel ?? "",
      ]),
    );
    playSfx("export");
    setToast({ msg: `ส่งออกประวัติโอนเก็บ ${rows.length} รายการเรียบร้อย` });
  };

  const maxDayBar = useMemo(() => {
    if (!data?.days.length) return 1;
    return Math.max(1, ...data.days.map((d) => Math.max(Math.abs(d.netProfit), d.swept)));
  }, [data?.days]);

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="staff-vault-panel">
      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {RANGES.map((r) => {
            const on = range === r.id;
            return (
              <button
                key={r.id}
                type="button"
                id={`vault-range-${r.id}`}
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setRange(r.id);
                }}
                className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-bold transition ${
                  on
                    ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white shadow-sm"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <BrandPngButton
            id="vault-export-csv"
            asset="export-csv"
            size="md"
            disabled={!data?.sweeps.length}
            ariaLabel="ส่งออกประวัติโอนเก็บ CSV"
            onClick={exportCsv}
          />
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              void load();
            }}
            disabled={loading}
            id="vault-refresh"
            className="fy-ghost-btn !min-h-[40px] !px-3.5 !text-xs"
          >
            <RefreshCw size={14} className={loading ? "animate-spin text-[var(--fintech-cobalt)]" : ""} /> รีเฟรช
          </button>
        </div>
      </div>

      {/* Staff Read-Only Notice */}
      {!canEdit && (
        <div
          className="fy-card flex flex-wrap items-center justify-between gap-2 border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs"
          id="vault-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-800 dark:text-amber-200">
            <Lock size={14} /> โหมดพนักงาน: ดูยอดกำไรสะสมและประวัติตัดโอนเก็บได้ครบทุกส่วน
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--fy-fg-m)]">ตัดยอดโอนเก็บเฉพาะเจ้าของร้าน</span>
            {onRequestOwnerUnlock && (
              <BrandPngButton
                id="vault-enable-write-btn"
                asset="enable-write"
                size="xs"
                ariaLabel="ปลดล็อกสิทธิ์เจ้าของร้าน (ENABLE WRITE)"
                onClick={onRequestOwnerUnlock}
              />
            )}
          </div>
        </div>
      )}

      {/* ── 1. Fintech Banking & X-Wallet 4 Hero Vault KPI Cards ── */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" id="vault-kpi-grid">
        {/* Card 1: Total Saved in Profit Vault */}
        <div
          className="flex min-w-0 flex-col justify-between rounded-[20px] border border-[#FFC400]/45 p-4 text-white shadow-lg sm:p-5"
          style={brandCardStyle("crown-gold")}
          id="vault-total-saved-card"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-[11px] font-bold text-white/85 sm:text-xs">
              <PiggyBank size={15} className="shrink-0" /> <span className="truncate">เงินโอนเก็บสะสมในเซฟ</span>
            </span>
            <Sparkles size={14} className="shrink-0 text-[#FFC400]" />
          </div>
          <div className="mt-2.5">
            <p className="font-mono text-xl font-extrabold tracking-tight tabular-nums text-white sm:text-3xl" id="vault-total-saved">
              {baht(sweptTotal)}
            </p>
            {sweptTotal > 0 && <ThaiCashBreakdownStrip amount={sweptTotal} maxChips={3} size="xs" className="mt-1.5" />}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-white/15 pt-2 text-[10px] text-white/80 sm:text-[11px]">
            <span className="tabular-nums">เก็บแล้ว {savedPct}%</span>
            <span className="font-mono font-bold tabular-nums text-[#FFC400]">
              {data?.allTime.byDestination.reduce((s, d) => s + d.count, 0) ?? 0} ครั้ง
            </span>
          </div>
        </div>

        {/* Card 2: Unswept Profit Ready to Sweep */}
        <div className="fy-card flex min-w-0 flex-col justify-between border-[var(--fintech-cobalt)]/30 p-4 sm:p-5" id="vault-available-card">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[var(--fintech-cobalt)]/12 text-[var(--fintech-cobalt)]">
              <Wallet size={15} />
            </span>
            <span className="truncate text-[11px] font-bold text-[var(--fy-fg-m)] sm:text-xs">กำไรรอตัดโอนเก็บ</span>
          </div>
          <div className="mt-2.5">
            <p
              className={`font-mono text-xl font-extrabold tracking-tight tabular-nums sm:text-3xl ${
                (data?.allTime.unsweptAvailable ?? 0) >= 0
                  ? "text-[#10B981]"
                  : "text-amber-600 dark:text-amber-400"
              }`}
              id="vault-unswept-available"
            >
              {baht(data?.allTime.unsweptAvailable ?? 0)}
            </p>
            {availableToSweep > 0 && (
              <ThaiCashBreakdownStrip amount={availableToSweep} maxChips={3} size="xs" className="mt-1.5" />
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--fy-border)] pt-2 text-[10px] sm:text-[11px]">
            <span className="truncate text-[var(--fy-fg-m)]">พร้อมดึงเข้าบัญชี</span>
            {canEdit && availableToSweep > 0 && (
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setAmount(String(availableToSweep));
                }}
                id="vault-fill-available-btn"
                className="min-h-[38px] rounded-xl bg-[var(--fintech-cobalt)] px-3 text-xs font-bold text-white transition hover:brightness-110 active:scale-95"
              >
                ดึงยอดนี้เลย
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Net Profit in Selected Period */}
        <div className="fy-card flex min-w-0 flex-col justify-between p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <TrendingUp size={15} />
            </span>
            <span className="truncate text-[11px] font-bold text-[var(--fy-fg-m)] sm:text-xs">
              กำไรสุทธิ ({RANGES.find((r) => r.id === range)?.label})
            </span>
          </div>
          <div className="mt-2.5">
            <p
              className={`font-mono text-xl font-extrabold tracking-tight tabular-nums sm:text-3xl ${
                (data?.period.netProfit ?? 0) >= 0
                  ? "text-[var(--fy-fg)]"
                  : "text-[#EF4444] dark:text-[#F43F5E]"
              }`}
              id="vault-period-net-profit"
            >
              {baht(data?.period.netProfit ?? 0)}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--fy-border)] pt-2 text-[10px] tabular-nums text-[var(--fy-fg-m)] sm:text-[11px]">
            <span className="truncate">รับ {baht(data?.period.revenue ?? 0)}</span>
            <span className="truncate text-[#EF4444] dark:text-[#F43F5E]">
              หัก −{baht((data?.period.cogs ?? 0) + (data?.period.expenses ?? 0))}
            </span>
          </div>
        </div>

        {/* Card 4: All-Time Cumulative Net Profit */}
        <div className="fy-card flex min-w-0 flex-col justify-between p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ShieldCheck size={15} />
            </span>
            <span className="truncate text-[11px] font-bold text-[var(--fy-fg-m)] sm:text-xs">กำไรสะสมรวม</span>
          </div>
          <div className="mt-2.5">
            <p className="font-mono text-xl font-extrabold tracking-tight tabular-nums text-[var(--fy-fg)] sm:text-3xl" id="vault-alltime-profit">
              {baht(allNetProfit)}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--fy-border)] pt-2 text-[10px] tabular-nums text-[var(--fy-fg-m)] sm:text-[11px]">
            <span className="truncate">ขาย {baht(data?.allTime.revenue ?? 0)}</span>
            <span className="rounded-md bg-[#10B981]/15 px-1.5 py-0.5 font-mono font-bold text-[#10B981]">
              เก็บ {baht(sweptTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* ── Royal Indigo Vault Savings Progress Ring Banner (Pattern 4 · Ref 753) ── */}
      <section className="ft-banner-indigo flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5" id="vault-progress-ring-banner">
        <div className="flex items-center gap-4">
          <div className="relative size-14 shrink-0">
            <svg className="size-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
              <circle cx="28" cy="28" r="22" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="5" />
              <circle
                cx="28"
                cy="28"
                r="22"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray="138.23"
                strokeDashoffset={138.23 * (1 - Math.min(1, Math.max(0, savedPct / 100)))}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold tabular-nums text-white">
              {savedPct}%
            </span>
          </div>
          <div>
            <p className="text-xs text-white/80">สัดส่วนกำไรที่โอนเก็บเข้าเซฟแล้ว (Vault Allocation)</p>
            <p className="font-mono text-base font-extrabold tabular-nums text-white sm:text-lg">
              {baht(sweptTotal)} จากกำไรสะสม {baht(Math.max(sweptTotal, allNetProfit))}
            </p>
          </div>
        </div>
        <div className="rounded-xl bg-white/14 px-3.5 py-2 text-right backdrop-blur-xs">
          <span className="block text-[10px] text-white/75">กำไรคงเหลือรอโอนเก็บ</span>
          <b className="font-mono text-sm font-extrabold tabular-nums text-white">{baht(availableToSweep)}</b>
        </div>
      </section>

      {/* ── 2. Transparent Profit Formula Strip ── */}
      <section className="fy-card min-w-0 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--fy-fg)]">
            <ShieldCheck size={15} className="shrink-0 text-[var(--fintech-cobalt)]" />
            <span>
              สมการคำนวณกำไรจริงช่วง {RANGES.find((r) => r.id === range)?.label} ({data?.period.orderCount ?? 0} บิล)
            </span>
          </p>
          <span className="text-[11px] leading-snug text-[var(--fy-fg-m)]">
            *ตัดยอดโอนเก็บไม่ถูกนับปนเป็นรายจ่ายร้าน ทำให้เห็นกำไรแท้จริง 100%
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-2.5">
            <span className="text-[11px] font-semibold text-[var(--fy-fg-m)]">1. ยอดขายรับจริง</span>
            <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[var(--fy-fg)]">{baht(data?.period.revenue ?? 0)}</p>
          </div>
          <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-2.5">
            <span className="text-[11px] font-semibold text-[var(--fy-fg-m)]">2. หักต้นทุนสินค้า</span>
            <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#EF4444] dark:text-[#F43F5E]">
              −{baht(data?.period.cogs ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-2.5">
            <span className="text-[11px] font-semibold text-[var(--fy-fg-m)]">3. หักรายจ่ายร้าน</span>
            <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#EF4444] dark:text-[#F43F5E]">
              −{baht(data?.period.expenses ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-2.5">
            <span className="text-[11px] font-bold text-[#10B981]">4. กำไรสุทธิที่ได้</span>
            <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#10B981]">
              {baht(data?.period.netProfit ?? 0)}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-[var(--fintech-cobalt)]/35 bg-[var(--fintech-cobalt)]/10 p-2.5 sm:col-span-1">
            <span className="text-[11px] font-bold text-[var(--fintech-cobalt)]">5. ตัดโอนเก็บช่วงนี้</span>
            <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[var(--fintech-cobalt)]">
              {baht(data?.period.sweptInPeriod ?? 0)}
            </p>
          </div>
        </div>
      </section>

      {/* ── 3. Main Split: Record Profit Sweep Form (Left) + Vault Breakdown Donut & 7-Day Chart (Right) ── */}
      <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-12">
        {/* Left (7 cols): Quick Profit Sweep Action Card (Owner Only) */}
        {canEdit && (
          <form
            onSubmit={submitSweep}
            className="fy-card grid grid-cols-1 min-w-0 content-start gap-3.5 p-4 sm:p-5 lg:col-span-7"
            id="vault-sweep-form"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--fy-fg)]">
                  <ArrowRightLeft size={18} className="text-[var(--fintech-cobalt)]" />
                  บันทึกตัดยอดโอนเก็บกำไร
                </h2>
                <p className="text-xs text-[var(--fy-fg-m)]">
                  เลือกช่องทางและกดแป้นตัวเลข Fintech เพื่อบันทึกยอดโอนแยกเก็บ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setShowKeypad((v) => !v);
                    if (!showKeypad) setShowCashCalc(false);
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                    showKeypad
                      ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
                  }`}
                >
                  แป้นตัวเลข
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setShowCashCalc((v) => !v);
                    if (!showCashCalc) setShowKeypad(false);
                  }}
                  id="vault-toggle-cash-calc"
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                    showCashCalc
                      ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
                  }`}
                >
                  <Calculator size={14} /> นับตามใบแบงค์
                </button>
              </div>
            </div>

            {/* Channel Selector */}
            <div className="grid grid-cols-3 gap-2">
              {CHANNELS.map((c) => {
                const Icon = c.icon;
                const on = channel === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    id={`vault-ch-${c.id}`}
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setChannel(c.id);
                    }}
                    className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-bold transition ${
                      on
                        ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white shadow-sm"
                        : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:bg-[var(--fy-card)]"
                    }`}
                  >
                    <Icon size={16} />
                    <span>{c.short}</span>
                  </button>
                );
              })}
            </div>

            {/* Destination Account / Vault Bucket Pills */}
            <div className="grid gap-1.5">
              <span className="text-xs font-bold text-[var(--fy-fg-m)]">โอนเข้ากระปุก / บัญชีปลายทาง</span>
              <div className="flex flex-wrap gap-1.5">
                {SWEEP_DESTINATIONS.map((d) => {
                  const on = destination === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setDestination(d);
                      }}
                      className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                        on
                          ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white"
                          : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setDestination("__custom__");
                  }}
                  className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    destination === "__custom__"
                      ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white"
                      : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  + ตั้งชื่อบัญชีเอง
                </button>
              </div>
              {destination === "__custom__" && (
                <input
                  type="text"
                  value={customDest}
                  onChange={(e) => setCustomDest(e.target.value)}
                  placeholder="เช่น บัญชีกสิกรเก็บกำไร, ตู้เซฟบ้าน..."
                  maxLength={50}
                  className="mt-1 min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] sm:text-xs"
                />
              )}
            </div>

            {/* Pattern 6: Interactive Fintech Amount Keypad */}
            {showKeypad && (
              <FintechAmountKeypad
                value={amount}
                onChange={(next) => {
                  setDenomCounts({});
                  setAmount(next);
                }}
                label="ยอดโอนเก็บเข้าเซฟ (กดแป้นตัวเลข)"
                targetAmount={availableToSweep > 0 ? availableToSweep : undefined}
                targetLabel="เก็บทั้งหมด"
              />
            )}

            {/* Optional Fast Cash Tally Calculator */}
            {showCashCalc && (
              <FastCashCounter
                counts={denomCounts}
                targetAmount={availableToSweep > 0 ? availableToSweep : undefined}
                title="นับแบงค์/เหรียญที่จะดึงเก็บเข้าเซฟ"
                onChange={(next, sumBaht) => {
                  setDenomCounts(next);
                  setAmount(sumBaht > 0 ? String(sumBaht) : "");
                }}
              />
            )}

            {/* Amount Input + Quick Banknote & Percentage Chips */}
            <div className="grid gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="vault-amount-input" className="text-xs font-extrabold text-[var(--fy-fg)]">
                  จำนวนเงินที่ตัดโอนเก็บ (บาท)
                </label>
                {availableToSweep > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setAmount(String(Math.round(availableToSweep * 0.5)));
                      }}
                      className="min-h-[38px] rounded-xl border border-[var(--fintech-cobalt)]/35 bg-[var(--fy-card)] px-3 text-xs font-bold tabular-nums text-[var(--fintech-cobalt)]"
                    >
                      เก็บครึ่งหนึ่ง ({baht(Math.round(availableToSweep * 0.5))})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setAmount(String(availableToSweep));
                      }}
                      id="vault-sweep-all-btn"
                      className="min-h-[38px] rounded-xl bg-[var(--fintech-cobalt)] px-3 text-xs font-bold tabular-nums text-white hover:brightness-110"
                    >
                      เก็บกำไรทั้งหมด ({baht(availableToSweep)})
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-black text-[var(--fintech-cobalt)]">฿</span>
                <input
                  id="vault-amount-input"
                  type="number"
                  min={1}
                  step="any"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={availableToSweep > 0 ? String(availableToSweep) : "ระบุยอดโอนเก็บ เช่น 500"}
                  required
                  className="min-h-12 flex-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-xl font-extrabold tabular-nums text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none"
                />
                {amount !== "" && (
                  <button
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setAmount("");
                    }}
                    className="fy-ghost-btn !size-11 !min-h-[44px] !min-w-[44px] !p-0"
                    aria-label="ล้างยอด"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Quick +Banknote Tap Buttons */}
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {THAI_DENOMS.filter((d) => d.kind === "note").map((n) => (
                  <button
                    key={n.value}
                    type="button"
                    id={`vault-tap-note-${n.value}`}
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      const cur = Math.max(0, Number(amount) || 0);
                      setAmount(String(cur + n.value));
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-1.5 py-1 text-xs font-extrabold tabular-nums text-[var(--fy-fg)] transition hover:border-[var(--fintech-cobalt)]/50 active:scale-95"
                  >
                    <ThaiMoneyIcon denom={n.value} size="xs" />
                    <span className="font-mono">+{n.value}</span>
                  </button>
                ))}
              </div>

              {Number(amount) >= 1 && (
                <div className="pt-1">
                  <ThaiCashBreakdownStrip amount={Number(amount)} maxChips={6} size="xs" />
                </div>
              )}
            </div>

            <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
              หมายเหตุช่วยจำ (ถ้ามี)
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={140}
                placeholder="เช่น โอนเก็บกำไรรอบดึกเข้ากสิกร, หยอดเซฟประจำวัน..."
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] sm:text-xs"
                id="vault-note-input"
              />
            </label>

            <button
              type="submit"
              disabled={busy || !(Number(amount) > 0)}
              id="vault-submit-btn"
              className="fy-pill-btn w-full !min-h-12 !text-sm tabular-nums disabled:opacity-45"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <PiggyBank size={17} />}
              ยืนยันตัดยอดโอนเก็บ {Number(amount) > 0 ? baht(Number(amount)) : ""}
            </button>
          </form>
        )}

        {/* Right (5 cols or 12 cols for Staff): Vault Buckets Summary + Donut Chart */}
        <div className={`grid grid-cols-1 min-w-0 content-start gap-4 ${canEdit ? "lg:col-span-5" : "lg:col-span-12 lg:grid-cols-2"}`}>
          <section className="fy-card p-4 sm:p-5">
            <h3 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">
              สัดส่วนกำไร: โอนเก็บแล้ว เทียบ รอโอนเก็บ
            </h3>
            <div className="mt-3">
              <JaguarDonutChart
                id="vault-split-donut"
                centerTitle="กำไรสะสม"
                emptyText="เมื่อมียอดขายและกำไร กราฟสัดส่วนเงินเก็บจะแสดงที่นี่"
                slices={[
                  { id: "saved", label: "โอนเก็บเข้าเซฟแล้ว", value: Math.max(0, sweptTotal), color: "#059669" },
                  { id: "unswept", label: "กำไรรอตัดโอนเก็บ", value: Math.max(0, availableToSweep), color: "#f59e0b" },
                ]}
              />
            </div>

            {/* Destination Buckets Breakdown */}
            {(data?.allTime.byDestination.length ?? 0) > 0 && (
              <div className="mt-4 border-t border-[var(--fy-border)] pt-3">
                <p className="mb-2 text-xs font-bold text-[var(--fy-fg-m)]">ยอดเงินเก็บแยกตามบัญชี / กระปุก</p>
                <ul className="grid gap-1.5 text-xs">
                  {data!.allTime.byDestination.map((b) => (
                    <li
                      key={b.destination}
                      className="flex items-center justify-between rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2"
                    >
                      <div>
                        <span className="font-bold text-[var(--fy-fg)]">{b.destination}</span>
                        <span className="ml-1.5 text-[11px] text-[var(--fy-fg-m)]">({b.count} ครั้ง)</span>
                      </div>
                      <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                        {baht(b.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 7-Day Net Profit vs Swept Pill Bars */}
          <section className="fy-card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-extrabold text-[var(--fy-fg)]">กำไรรายวันเทียบยอดโอนเก็บ (7 วัน)</h3>
              <span className="text-[11px] text-[var(--fy-fg-m)]">
                <span className="font-bold text-emerald-600">■</span> โอนเก็บ ·{" "}
                <span className="font-bold text-amber-500">■</span> กำไร
              </span>
            </div>

            <div className="mt-4 grid h-32 grid-cols-7 items-end gap-2">
              {(data?.days ?? []).map((d) => {
                const pPct = d.netProfit > 0 ? Math.max(10, Math.round((d.netProfit / maxDayBar) * 100)) : 4;
                const sPct = d.swept > 0 ? Math.max(10, Math.round((d.swept / maxDayBar) * 100)) : 4;
                return (
                  <div key={d.date} className="flex h-full flex-col items-center justify-end gap-1">
                    <div className="flex h-24 w-full items-end justify-center gap-1 rounded-xl bg-[var(--fy-muted)] p-1 ring-1 ring-[var(--fy-border)]">
                      <div
                        style={{ height: `${pPct}%` }}
                        title={`กำไร ${baht(d.netProfit)}`}
                        className={`w-2.5 rounded-full ${d.netProfit > 0 ? "bg-amber-400" : "bg-slate-300/50 dark:bg-white/10"}`}
                      />
                      <div
                        style={{ height: `${sPct}%` }}
                        title={`โอนเก็บ ${baht(d.swept)}`}
                        className={`w-2.5 rounded-full ${d.swept > 0 ? "bg-emerald-600" : "bg-slate-300/50 dark:bg-white/10"}`}
                      />
                    </div>
                    <span className="font-mono text-[10px] font-bold text-[var(--fy-fg-m)]">
                      {d.date.slice(8)}/{d.date.slice(5, 7)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* ── 4. Profit Sweep History Table / Cards ── */}
      <section className="fy-card p-4 sm:p-5" id="vault-history-section">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-extrabold text-[var(--fy-fg)]">
              ประวัติการตัดยอดโอนเก็บกำไร ({data?.sweeps.length ?? 0} รายการ)
            </h3>
            <p className="text-xs text-[var(--fy-fg-m)]">
              ตรวจสอบย้อนหลังได้ทุกครั้งว่าโอนเก็บเมื่อไหร่ เข้าบัญชีไหน พร้อมไอคอนธนบัตรไทยตามยอด
            </p>
          </div>
        </div>

        {!data?.sweeps.length ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[var(--fy-border)] bg-[var(--fy-muted)]/50 py-10 text-center text-xs text-[var(--fy-fg-m)]">
            ยังไม่มีรายการตัดยอดโอนเก็บในช่วงเวลานี้ — กรอกยอดด้านบนแล้วกด “ยืนยันตัดยอดโอนเก็บ” ได้เลย
          </div>
        ) : (
          <ul className="mt-4 grid gap-2.5" id="vault-sweep-list">
            {data.sweeps.map((item) => {
              const ch = CHANNELS.find((c) => c.id === item.channel) ?? CHANNELS[0];
              const ChIcon = ch.icon;
              const isEditingThis = editing?.id === item.id;

              return (
                <li
                  key={item.id}
                  id={`vault-sweep-row-${item.id}`}
                  className="relative overflow-hidden rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-3.5 transition hover:border-emerald-500/45"
                >
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-emerald-500" />
                  <div className="flex flex-wrap items-start justify-between gap-3 pl-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <div className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border ${ch.badgeCls}`}>
                        <ChIcon size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-sm font-extrabold text-[var(--fy-fg)]">
                            {item.destination}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${ch.badgeCls}`}>
                            {ch.short}
                          </span>
                        </div>
                        {item.note && <p className="mt-0.5 text-xs text-[var(--fy-fg-m)]">หมายเหตุ: {item.note}</p>}
                        <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--fy-fg-m)]">
                          <Clock size={11} /> {fmtDateTime(item.at)}
                          {item.staffLabel ? ` · โดย ${item.staffLabel}` : ""}
                        </p>
                        <ThaiCashBreakdownStrip amount={item.amount} maxChips={5} size="xs" className="mt-2" />
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                      <span className="font-mono text-lg font-black text-emerald-600 dark:text-emerald-400">
                        +{baht(item.amount)}
                      </span>
                      {canEdit ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              unlockSfx();
                              playSfx("tap");
                              setEditing(
                                isEditingThis
                                  ? null
                                  : {
                                      id: item.id,
                                      amount: String(item.amount),
                                      channel: item.channel,
                                      destination: item.destination,
                                      note: item.note ?? "",
                                    },
                              );
                            }}
                            className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3 !text-xs"
                            id={`vault-edit-${item.id}`}
                          >
                            <Pencil size={12} /> แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeSweep(item)}
                            className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3 text-rose-600 dark:text-rose-400"
                            aria-label="ลบรายการโอนเก็บ"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[var(--fy-fg-m)]">
                          <CheckCircle2 size={11} className="text-emerald-600" /> โอนเก็บแล้ว
                        </span>
                      )}
                    </div>
                  </div>

                  {canEdit && isEditingThis && editing && (
                    <form
                      onSubmit={saveEdit}
                      className="mt-3 grid gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3 text-xs"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <label className="grid gap-1 font-semibold text-[var(--fy-fg-m)]">
                          จำนวนเงิน (฿)
                          <input
                            type="number"
                            min={1}
                            value={editing.amount}
                            onChange={(e) => setEditing({ ...editing, amount: e.target.value })}
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 font-mono text-base font-black text-[var(--fy-fg)] sm:text-sm"
                          />
                        </label>
                        <label className="grid gap-1 font-semibold text-[var(--fy-fg-m)]">
                          ช่องทาง
                          <select
                            value={editing.channel}
                            onChange={(e) => setEditing({ ...editing, channel: e.target.value as SweepChannel })}
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
                          >
                            {CHANNELS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.short}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="grid gap-1 font-semibold text-[var(--fy-fg-m)]">
                          บัญชีปลายทาง
                          <input
                            type="text"
                            value={editing.destination}
                            onChange={(e) => setEditing({ ...editing, destination: e.target.value })}
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
                          />
                        </label>
                      </div>
                      <label className="grid gap-1 font-semibold text-[var(--fy-fg-m)]">
                        หมายเหตุ
                        <input
                          type="text"
                          value={editing.note}
                          onChange={(e) => setEditing({ ...editing, note: e.target.value })}
                          className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
                        />
                      </label>
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setEditing(null);
                          }}
                          className="fy-ghost-btn !min-h-[44px] !px-4 !text-xs"
                        >
                          ยกเลิก
                        </button>
                        <button type="submit" disabled={busy} className="fy-pill-btn !min-h-[44px] !px-4 !text-xs">
                          <Save size={13} /> บันทึก
                        </button>
                      </div>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
