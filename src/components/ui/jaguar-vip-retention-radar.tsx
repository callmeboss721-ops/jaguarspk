import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Phone, RefreshCw, Stamp } from "lucide-react";
import { LINE_ID, LINE_URL } from "@/lib/catalog";
import { STAMP_GOAL } from "@/lib/member-helpers";
import {
  staffVipRetentionRadar,
  type VipRadarMember,
  type VipRetentionRadarData,
} from "@/lib/ops-api";
import { playSfx } from "@/lib/sfx";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";

export type RadarTab = "ready" | "almost" | "at_risk";
export type InactiveDaysOption = 7 | 14 | 30;
export type RadarToast = { msg: string; error?: boolean } | null;

export interface JaguarVipRetentionRadarProps {
  token: string;
  onPickMember: (lookupKey: string) => void;
  setToast?: (t: RadarToast) => void;
}

function formatThaiPhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const d = raw.replace(/\D/g, "");
  return /^0\d{9}$/.test(d) ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : raw;
}

function formatLastVisit(days: number | null): string {
  if (days === null || days === undefined) return "ยังไม่มีประวัติเข้าใช้";
  if (days <= 0) return "วันนี้";
  if (days === 1) return "เมื่อวาน";
  return `${days} วันที่แล้ว`;
}

function buildVipFollowUpMessage(member: VipRadarMember, tab: RadarTab): string {
  const name = member.nickname || member.displayName || "ลูกค้า VIP";
  const kratomReady = member.kratomPoints >= STAMP_GOAL;
  const cannabisReady = member.cannabisPoints >= STAMP_GOAL;
  const kindLabel = member.nearestKind === "kratom" ? "น้ำกระท่อม" : "ดอกกัญชา";

  if (tab === "ready" || kratomReady || cannabisReady) {
    const readyCardLabel =
      kratomReady && cannabisReady
        ? "น้ำกระท่อมและดอกกัญชา"
        : kratomReady
          ? "น้ำกระท่อม"
          : "ดอกกัญชา";
    return `สวัสดีคุณ${name} ครับ ร้าน JAGUAR SPK แจ้งข่าวดี! บัตรสะสมแต้ม${readyCardLabel}ของคุณครบ 10/10 แต้มแล้ว แวะมารับของแถมฟรี 1 ชิ้นได้เลยครับ เปิดบริการ 24 ชม. ซอยบุญศิริ 6 LINE ${LINE_ID}`;
  }

  if (tab === "at_risk") {
    const gapText =
      member.daysSinceLastVisit !== null && member.daysSinceLastVisit > 0
        ? `ไม่ได้เจอกัน ${member.daysSinceLastVisit} วันแล้ว `
        : "";
    const pointsText =
      member.maxPoints > 0
        ? `บัตร${kindLabel}ยังมี ${member.maxPoints}/${STAMP_GOAL} แต้มรอสะสมต่ออยู่นะครับ`
        : "แวะมาสะสมแต้มบัตรสมาชิก VIP ต่อได้เลยนะครับ";
    return `คิดถึงคุณ${name} ครับ จากร้าน JAGUAR SPK ซอยบุญศิริ 6 ${gapText}${pointsText} สั่งครบ ฿150 ส่งฟรี 24 ชม. ที่ LINE ${LINE_ID}`;
  }

  return `สวัสดีคุณ${name} ครับ ร้าน JAGUAR SPK นะครับ บัตร${kindLabel}ของคุณมี ${member.maxPoints}/10 แต้มแล้ว ขาดอีกแค่ ${member.stampsToGoal} แต้มก็รับฟรี 1 ชิ้นเลยครับ แวะมาหรือสั่งส่งดึกได้ 24 ชม. ที่ LINE ${LINE_ID}`;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy for iOS/HTTP webviews.
    }
  }
  if (typeof document === "undefined") return false;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  ta.style.pointerEvents = "none";
  try {
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    ta.remove();
  }
}

function StampMeterRow({
  icon,
  label,
  points,
  tone,
}: {
  icon: string;
  label: string;
  points: number;
  tone: "emerald" | "violet";
}) {
  const safePts = Math.min(STAMP_GOAL, Math.max(0, points));
  const remaining = Math.max(0, STAMP_GOAL - safePts);
  const isReady = safePts >= STAMP_GOAL;
  const isAlmost = !isReady && safePts >= 7;

  const filledCls =
    tone === "emerald"
      ? "bg-gradient-to-t from-emerald-600 to-emerald-400 border-emerald-400/70"
      : "bg-gradient-to-t from-violet-600 to-fuchsia-400 border-fuchsia-400/70";
  const statusCls = isReady
    ? "text-amber-700 dark:text-amber-300 font-extrabold"
    : isAlmost
      ? tone === "emerald"
        ? "text-emerald-700 dark:text-emerald-300 font-bold"
        : "text-violet-700 dark:text-violet-300 font-bold"
      : "text-[var(--fy-fg-m)]";

  return (
    <div className="grid grid-cols-1 min-w-0 gap-1">
      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-[var(--fy-fg)]">
          <img src={icon} alt="" className="size-4 shrink-0 object-contain" />
          {label}
          <span className="font-mono font-black">
            {safePts}/{STAMP_GOAL}
          </span>
        </span>
        <span className={statusCls}>
          {isReady ? "ครบ 10 พร้อมแลกฟรี!" : `ขาดอีก ${remaining} แต้ม!`}
        </span>
      </div>
      <div className="grid grid-cols-10 gap-1" aria-label={`${label} ${safePts} จาก 10 แต้ม`}>
        {Array.from({ length: STAMP_GOAL }, (_, idx) => {
          const filled = idx < safePts;
          const isTenth = idx === STAMP_GOAL - 1;
          return (
            <span
              key={idx}
              className={`h-2.5 rounded-full border transition-all ${
                filled
                  ? isTenth
                    ? "border-amber-300 bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_6px_rgba(251,191,36,0.65)]"
                    : filledCls
                  : isTenth
                    ? "border-amber-400/45 bg-amber-500/10"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)]"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

const THRESHOLD_OPTIONS: InactiveDaysOption[] = [7, 14, 30];

export function JaguarVipRetentionRadar({ token, onPickMember, setToast }: JaguarVipRetentionRadarProps) {
  const [inactiveDays, setInactiveDays] = useState<InactiveDaysOption>(14);
  const [tab, setTab] = useState<RadarTab>("almost");
  const [data, setData] = useState<VipRetentionRadarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);
  const hasAutoPickedRef = useRef(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  const selectTab = (next: RadarTab) => {
    hasAutoPickedRef.current = true;
    playSfx("tap");
    setTab(next);
  };

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    void staffVipRetentionRadar({ data: { token, inactiveDays } })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (!hasAutoPickedRef.current) {
          hasAutoPickedRef.current = true;
          if (res.summary.almostCount > 0) setTab("almost");
          else if (res.summary.readyCount > 0) setTab("ready");
          else if (res.summary.atRiskCount > 0) setTab("at_risk");
          else setTab("almost");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "โหลดข้อมูลเรดาร์ลูกค้า VIP ไม่สำเร็จ");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, inactiveDays, reloadNonce]);

  const visibleMembers = useMemo(() => {
    const list = data?.members ?? [];
    if (tab === "ready") return list.filter((m) => m.segment === "ready");
    if (tab === "almost") return list.filter((m) => m.segment === "almost");
    // CRITICAL: Must filter `m.isAtRisk` (not `m.segment === "at_risk"`) so lapsed 7–9/10 VIPs
    // appear in the At-Risk tab too and match `summary.atRiskCount`.
    return list.filter((m) => m.isAtRisk);
  }, [data, tab]);

  const summary = data?.summary ?? {
    totalMembers: 0,
    readyCount: 0,
    almostCount: 0,
    atRiskCount: 0,
    nearlyCloseRevenueEst: 0,
  };

  const actionableCount = useMemo(
    () => (data?.members ?? []).filter((m) => m.segment === "ready" || m.segment === "almost" || m.isAtRisk).length,
    [data],
  );
  const headerBadge = loading && !data ? "กำลังโหลด..." : `${actionableCount} คนต้องทัก`;

  const handleCopyMessage = async (member: VipRadarMember) => {
    const msg = buildVipFollowUpMessage(member, tab);
    const ok = await copyTextWithFallback(msg);
    if (ok) {
      playSfx("cheers");
      setCopiedUserId(member.userId);
      setToast?.({ msg: `คัดลอกข้อความทักคุณ${member.nickname || member.displayName} แล้ว` });
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedUserId((cur) => (cur === member.userId ? null : cur));
      }, 2000);
    } else {
      playSfx("error");
      setToast?.({ msg: "คัดลอกข้อความไม่สำเร็จ ลองใหม่อีกครั้ง", error: true });
    }
  };

  return (
    <section className="fy-card grid grid-cols-1 min-w-0 gap-3.5 p-4 sm:p-5" id="vip-retention-radar">
      <MedallionSectionHeader
        icon="/brand/v4/png/128/crown-vip.png"
        title="เรดาร์ลูกค้า VIP · แต้มใกล้ครบ 10"
        subtitle="JAGUAR SPK · บอร์ดดูแลลูกค้าประจำ"
        badge={headerBadge}
        actions={
          <button
            type="button"
            onClick={() => {
              playSfx("tap");
              setReloadNonce((n) => n + 1);
            }}
            aria-label="รีเฟรชเรดาร์ลูกค้า VIP"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-black/35 px-3 text-xs font-bold text-amber-200 transition hover:bg-black/55 active:scale-95"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">รีเฟรช</span>
          </button>
        }
      />

      {/* 3 Clickable KPI Segment Tabs (>= 44px touch targets) */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3" role="tablist" aria-label="กลุ่มลูกค้า VIP">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ready"}
          id="vip-radar-tab-ready"
          onClick={() => selectTab("ready")}
          className={`flex min-h-[72px] items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
            tab === "ready"
              ? "border-amber-500 bg-gradient-to-br from-amber-500/18 via-yellow-500/10 to-emerald-500/10 ring-2 ring-amber-400/35"
              : "border-[var(--fy-border)] bg-[var(--fy-muted)]/60 hover:bg-[var(--fy-muted)]"
          }`}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-amber-400/70 bg-gradient-to-br from-[#091f14] to-[#1a1507] p-1.5">
            <img src="/brand/v4/png/128/reward-gift.png" alt="" className="size-full object-contain" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate font-display text-xs font-extrabold sm:text-sm">พร้อมแลกฟรี (10/10)</p>
              <span className="shrink-0 font-mono text-lg font-black text-amber-700 dark:text-amber-300">
                {summary.readyCount}
              </span>
            </div>
            <p className="truncate text-[11px] text-[var(--fy-fg-m)]">ครบ 10 แต้มพร้อมรับของแถม</p>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "almost"}
          id="vip-radar-tab-almost"
          onClick={() => selectTab("almost")}
          className={`flex min-h-[72px] items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
            tab === "almost"
              ? "border-emerald-500 bg-gradient-to-br from-emerald-500/18 via-teal-500/10 to-amber-500/10 ring-2 ring-emerald-400/35"
              : "border-[var(--fy-border)] bg-[var(--fy-muted)]/60 hover:bg-[var(--fy-muted)]"
          }`}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-emerald-400/70 bg-gradient-to-br from-[#091f14] to-[#1a1507] p-1.5">
            <img src="/brand/v4/png/128/stamp-coin.png" alt="" className="size-full object-contain" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate font-display text-xs font-extrabold sm:text-sm">ใกล้ครบ 10 (7–9 แต้ม)</p>
              <span className="shrink-0 font-mono text-lg font-black text-emerald-700 dark:text-emerald-300">
                {summary.almostCount}
              </span>
            </div>
            <p className="truncate font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              โอกาสปิดยอด ~฿{summary.nearlyCloseRevenueEst.toLocaleString("th-TH")}
            </p>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "at_risk"}
          id="vip-radar-tab-at-risk"
          onClick={() => selectTab("at_risk")}
          className={`flex min-h-[72px] items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
            tab === "at_risk"
              ? "border-rose-500/80 bg-gradient-to-br from-rose-500/15 via-amber-500/10 to-transparent ring-2 ring-rose-400/30"
              : "border-[var(--fy-border)] bg-[var(--fy-muted)]/60 hover:bg-[var(--fy-muted)]"
          }`}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-rose-400/65 bg-gradient-to-br from-[#091f14] to-[#1a1507] p-1.5">
            <img src="/brand/v4/png/128/rank-shield.png" alt="" className="size-full object-contain" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate font-display text-xs font-extrabold sm:text-sm">VIP เงียบหาย</p>
              <span className="shrink-0 font-mono text-lg font-black text-rose-700 dark:text-rose-300">
                {summary.atRiskCount}
              </span>
            </div>
            <p className="truncate text-[11px] text-[var(--fy-fg-m)]">ห่างหายตั้งแต่ {inactiveDays} วันขึ้นไป</p>
          </div>
        </button>
      </div>

      {/* At-Risk Inactivity Threshold Chips */}
      {tab === "at_risk" && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/60 px-3 py-2"
          id="vip-radar-threshold-bar"
        >
          <span className="text-xs font-bold text-[var(--fy-fg-m)]">เกณฑ์ลูกค้าประจำเงียบหาย:</span>
          <div className="flex flex-wrap gap-1.5">
            {THRESHOLD_OPTIONS.map((days) => {
              const active = inactiveDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setInactiveDays(days);
                  }}
                  id={`vip-radar-days-${days}`}
                  className={`min-h-[44px] rounded-xl border px-3.5 font-mono text-xs font-extrabold transition active:scale-95 ${
                    active
                      ? "border-amber-500 bg-amber-500/20 text-amber-800 dark:border-amber-400 dark:text-amber-200"
                      : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                  }`}
                >
                  {days} วัน
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Body: Loading / Error / Empty / Member Cards */}
      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/8 p-6 text-center">
          <p className="text-xs font-bold text-rose-700 dark:text-rose-300">{error}</p>
          <button
            type="button"
            onClick={() => {
              playSfx("tap");
              setReloadNonce((n) => n + 1);
            }}
            className="fy-ghost-btn !min-h-[44px] !px-4 !text-xs"
          >
            <RefreshCw size={14} /> ลองโหลดใหม่
          </button>
        </div>
      ) : loading && !data ? (
        <div className="grid grid-cols-1 min-w-0 gap-2.5 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/70"
            />
          ))}
        </div>
      ) : visibleMembers.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed border-[var(--fy-border)] bg-[var(--fy-muted)]/40 p-6 text-center"
          id="vip-radar-empty"
        >
          <p className="font-display text-sm font-extrabold text-[var(--fy-fg)]">
            {tab === "ready"
              ? "ยังไม่มีลูกค้าที่แต้มครบ 10/10 รอแลกฟรีในตอนนี้"
              : tab === "almost"
                ? "ยังไม่มีลูกค้าที่สะสมถึง 7–9 แต้มในตอนนี้"
                : `ยังไม่มีลูกค้าประจำที่เงียบหายเกิน ${inactiveDays} วัน`}
          </p>
          <p className="mt-1 text-xs text-[var(--fy-fg-m)]">
            {summary.totalMembers === 0
              ? "เมื่อมีการสะสมแต้มในระบบ รายชื่อลูกค้า VIP จะปรากฏที่นี่อัตโนมัติ"
              : `ระบบติดตามสมาชิกทั้งหมด ${summary.totalMembers.toLocaleString("th-TH")} คนจากข้อมูลจริงในฐานข้อมูล`}
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2" id="vip-radar-list">
          {visibleMembers.map((m) => {
            const formattedPhone = formatThaiPhone(m.phone);
            const isCopied = copiedUserId === m.userId;
            const accentBorder =
              m.segment === "ready"
                ? "border-amber-500/45"
                : m.segment === "almost"
                  ? "border-emerald-500/40"
                  : "border-rose-500/35";

            return (
              <article
                key={m.userId}
                className={`flex min-w-0 flex-col justify-between gap-3 rounded-2xl border ${accentBorder} bg-[var(--fy-muted)]/55 p-3.5 transition hover:border-amber-400/60`}
              >
                {/* Member Identity & Lifetime Stats */}
                <div className="grid grid-cols-1 min-w-0 gap-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate font-display text-sm font-black text-[var(--fy-fg)]">
                          {m.displayName}
                        </h3>
                        {tab === "at_risk" && m.segment === "almost" && (
                          <span className="rounded-full border border-emerald-500/45 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                            ใกล้ครบ 10
                          </span>
                        )}
                      </div>
                      {formattedPhone && (
                        <p className="font-mono text-xs font-semibold text-[var(--fy-fg-m)]">{formattedPhone}</p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] px-2 py-1 text-[11px] font-bold text-[var(--fy-fg-m)]">
                      {formatLastVisit(m.daysSinceLastVisit)}
                    </span>
                  </div>

                  <p className="text-[11px] font-semibold text-[var(--fy-fg-m)]">
                    รวม <b className="font-mono text-[var(--fy-fg)]">{m.totalStamps.toLocaleString("th-TH")}</b> แต้ม ·
                    แลกแล้ว <b className="font-mono text-[var(--fy-fg)]">{m.redeemCount}</b> ครั้ง ·{" "}
                    <b className="font-mono text-emerald-700 dark:text-emerald-300">
                      ฿{m.totalSpend.toLocaleString("th-TH")}
                    </b>
                    {m.orderCount > 0 ? ` (${m.orderCount} บิล)` : ""}
                  </p>
                </div>

                {/* Dual 10-Pip Stamp Progress Meters */}
                <div className="grid grid-cols-1 min-w-0 gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)]/80 p-2.5">
                  <StampMeterRow
                    icon="/brand/v4/png/128/kratom-bottle.png"
                    label="น้ำกระท่อม"
                    points={m.kratomPoints}
                    tone="emerald"
                  />
                  <StampMeterRow
                    icon="/brand/v4/png/128/cannabis-pass.png"
                    label="ดอกกัญชา"
                    points={m.cannabisPoints}
                    tone="violet"
                  />
                </div>

                {/* 4 One-Tap >=44px Action Buttons */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      onPickMember(m.lookupKey);
                    }}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 text-xs font-extrabold text-white shadow-xs transition hover:brightness-110 active:scale-95"
                  >
                    <Stamp size={14} /> ปั๊มแต้ม
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyMessage(m)}
                    className="inline-flex min-h-[44px] flex-[1.35] items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-800 transition hover:bg-amber-500/25 active:scale-95 dark:text-amber-200"
                  >
                    {isCopied ? <Check size={14} className="text-emerald-600 dark:text-emerald-300" /> : <Copy size={14} />}
                    {isCopied ? "คัดลอกแล้ว!" : "คัดลอกข้อความทัก VIP"}
                  </button>

                  {m.phone && (
                    <a
                      href={`tel:${m.phone}`}
                      onClick={() => playSfx("tap")}
                      aria-label={`โทรหา ${m.displayName}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-xs font-extrabold text-[var(--fy-fg)] transition hover:bg-[var(--fy-muted)] active:scale-95"
                    >
                      <Phone size={14} /> โทร
                    </a>
                  )}

                  <a
                    href={LINE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => playSfx("tap")}
                    aria-label={`เปิด LINE ติดต่อ ${m.displayName}`}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/12 px-3 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-500/20 active:scale-95 dark:text-emerald-200"
                  >
                    <img src="/brand/v4/png/128/line-chat.png" alt="" className="size-4 shrink-0 object-contain" />
                    LINE
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
