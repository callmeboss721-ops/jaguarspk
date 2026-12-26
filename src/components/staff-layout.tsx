import { lazy, Suspense, useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUp,
  Compass,
  History,
  LayoutGrid,
  Moon,
  Pencil,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "@/components/staff/StaffLucide3DBridge";
import { CyberSparkleGif } from "@/components/ui/cyber-motion-badges";
import { JaguarStaffProfileSwitcher } from "@/components/staff/JaguarStaffProfileSwitcher";
import { JaguarIcon3D } from "@/components/ui/jaguar-icon-3d";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { channelForView } from "@/lib/staff-channels";
import { StatusPill } from "@/components/ui/status-pill";
import { AnimatedMoney } from "@/components/ui/animated-money";
import { prefetchStaffTab } from "@/lib/staff-query";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { useStaffSound } from "@/lib/staffSound";
import { StaffIcon, type StaffIconVariant } from "@/components/staff/StaffIcon";
import { playActionFx } from "@/lib/jaguar-action-fx";
import { JaguarActionFxLayer } from "@/components/ui/JaguarActionFxLayer";
import { announceVoice, preloadHotVoices, useVoiceAnnouncer } from "@/lib/voice";
import type { LegacyOwnerView, OwnerView } from "@/lib/staff-views";
import "@/styles/backoffice-cyber.css";
import "@/styles/jaguar-staff-ops-bugfix-v43.css";
import "@/styles/staff-ops-upgrade.css";

// Sheet + channel grid carry the motion runtime — load only when the menu first opens.
const JaguarStaffMenuSheet = lazy(() => import("@/components/ui/jaguar-staff-menu-sheet"));
const JaguarCenterFabNavbar = lazy(() =>
  import("@/components/ui/jaguar-center-fab-navbar").then((m) => ({ default: m.JaguarCenterFabNavbar })),
);

export type BottomBarTabId = "dash" | "pos" | "orders" | "shift" | "menu";

export interface StaffBottomTabMeta {
  id: BottomBarTabId;
  label: string;
  short: string;
  icon: string;
  staffIcon: string;
  staffIconVariant: StaffIconVariant;
  targetView?: LegacyOwnerView;
}

export const PRIMARY_5_NAV: readonly StaffBottomTabMeta[] = [
  {
    id: "dash",
    label: "ภาพรวม",
    short: "ภาพรวม",
    icon: BRAND_ASSETS.extra_ops.overview,
    staffIcon: "award-2026",
    staffIconVariant: "gold",
    targetView: "dash",
  },
  {
    id: "orders",
    label: "ออเดอร์",
    short: "ออเดอร์",
    icon: BRAND_ASSETS.ops_modern.orders_list,
    staffIcon: "ui-list",
    staffIconVariant: "gold",
    targetView: "orders",
  },
  {
    id: "pos",
    label: "POS ขาย",
    short: "POS ขาย",
    icon: BRAND_ASSETS.ops_modern.pos_tablet,
    staffIcon: "staff-pos",
    staffIconVariant: "neon",
    targetView: "pos",
  },
  {
    id: "shift",
    label: "ปิดกะ/เงิน",
    short: "ปิดกะ/เงิน",
    icon: BRAND_ASSETS.ops_modern.shift_safe,
    staffIcon: "ui-shift",
    staffIconVariant: "gold",
    targetView: "shift",
  },
  {
    id: "menu",
    label: "เมนู",
    short: "เมนู",
    icon: BRAND_ASSETS.extra_ops.settings,
    staffIcon: "ui-menu",
    staffIconVariant: "solid",
  },
];

export interface StaffLayoutProps {
  isOwner: boolean;
  activeView: LegacyOwnerView;
  onViewChange: (v: LegacyOwnerView) => void;
  staffName: string;
  onStaffNameChange: (name: string) => void;
  shiftRunning?: boolean;
  writeEnabled?: boolean;
  search?: string;
  onSearchChange?: (q: string) => void;
  loading?: boolean;
  onRefresh?: () => void;
  soundOn?: boolean;
  onToggleSound?: () => void;
  theme?: "dark" | "light";
  onToggleTheme?: () => void;
  token?: string;
  activeOrders?: number;
  lowStockCount?: number;
  todayRevenue?: number;
  todayStamps?: number;
  counterCashBalance?: number;
  workingCapitalBalance?: number;
  safeBalance?: number;
  onOpenQuickWorkingCapital?: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function StaffCyberDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none select-none py-0.5 ${className}`} aria-hidden="true">
      <img
        src={BRAND_ASSETS.decor_staff.divider}
        alt=""
        width={1024}
        height={56}
        loading="lazy"
        decoding="async"
        className="mx-auto h-3.5 w-full max-w-4xl object-contain opacity-85"
      />
    </div>
  );
}

function resolveActiveBottomTab(view: LegacyOwnerView): BottomBarTabId {
  if (view === "dash") return "dash";
  if (view === "pos" || view === "perks" || view === "staffbuy") return "pos";
  if (view === "orders") return "orders";
  if (view === "shift") return "shift";
  return "menu";
}

interface SmartLandmark {
  label: string;
  el: HTMLElement;
}

export function StaffLayout({
  isOwner,
  activeView,
  onViewChange,
  staffName,
  onStaffNameChange,
  shiftRunning = true,
  writeEnabled,
  search = "",
  onSearchChange,
  loading = false,
  onRefresh,
  soundOn = true,
  onToggleSound,
  theme = "dark",
  onToggleTheme,
  token = "",
  activeOrders = 0,
  lowStockCount = 0,
  counterCashBalance,
  workingCapitalBalance,
  safeBalance,
  onOpenQuickWorkingCapital,
  onLogout,
  children,
}: StaffLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetMounted, setSheetMounted] = useState(false);
  useEffect(() => {
    if (drawerOpen) setSheetMounted(true);
  }, [drawerOpen]);
  const [compactHeader, setCompactHeader] = useState(false);
  const [landmarks, setLandmarks] = useState<SmartLandmark[]>([]);
  const { speakingText, voiceMuted, toggleVoice } = useVoiceAnnouncer();
  const staffSound = useStaffSound();
  const activeBottomTab = drawerOpen ? "menu" : resolveActiveBottomTab(activeView);
  const isDark = theme === "dark";
  const isWriteOn = writeEnabled ?? (isOwner || shiftRunning);
  const staffDisplayName = staffName.trim();

  // Live sync indicator: reflects the real React Query state instead of just
  // the write mode — syncing while fetching, error (tap to retry) on failure.
  const queryClient = useQueryClient();
  const fetchingCount = useIsFetching();
  const [hasSyncError, setHasSyncError] = useState(false);
  useEffect(() => {
    const compute = () =>
      setHasSyncError(
        queryClient.getQueryCache().findAll().some((q) => q.state.status === "error"),
      );
    compute();
    return queryClient.getQueryCache().subscribe(compute);
  }, [queryClient]);
  const syncState: "live" | "syncing" | "sync-error" = hasSyncError
    ? "sync-error"
    : fetchingCount > 0
      ? "syncing"
      : "live";

  useEffect(() => {
    preloadHotVoices();
  }, []);

  // Auto-compact sticky header & show Scroll-to-Top button smoothly via passive rAF scroll listener
  useEffect(() => {
    if (typeof window === "undefined") return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY || 0;
        setCompactHeader((prev) => (y > 52 ? true : y < 20 ? false : prev));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // Scan visible [data-smart-section] landmarks inside the currently active (non-hidden) tab
  const refreshLandmarks = useCallback(() => {
    if (typeof document === "undefined") return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("main [data-smart-section]"));
    const seen = new Set<string>();
    const visible: SmartLandmark[] = [];
    for (const el of nodes) {
      if (el.offsetParent === null) continue;
      const label = (el.getAttribute("data-smart-section") ?? "").trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      visible.push({ label, el });
    }
    setLandmarks(visible);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = window.setTimeout(refreshLandmarks, 90);
    return () => window.clearTimeout(t);
  }, [activeView, drawerOpen, refreshLandmarks]);

  /** Smart-jump (moved from the old floating dock into the เมนู drawer). */
  const jumpTo = (target: HTMLElement | "top") => {
    unlockSfx();
    playSfx("tap");
    setDrawerOpen(false);
    window.setTimeout(() => {
      if (target === "top") window.scrollTo({ top: 0, behavior: "smooth" });
      else target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const showSearch =
    activeView === "pos" ||
    activeView === "stock" ||
    activeView === "menu" ||
    activeView === "orders" ||
    activeView === "stamp";

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const handleSelect = (view: LegacyOwnerView, postEvent?: string) => {
    unlockSfx();
    playSfx(view === "pos" ? "tap" : "filter");
    onViewChange(view);
    setDrawerOpen(false);
    if (postEvent && typeof window !== "undefined") {
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent(postEvent));
      }, 60);
    }
  };

  const activeChannel = channelForView(activeView);

  const handlePrefetch = (view?: LegacyOwnerView) => {
    if (!view || !token) return;
    prefetchStaffTab(view, token);
  };

  const handleTabTap = (tab: StaffBottomTabMeta) => {
    if (tab.id === "menu") {
      unlockSfx();
      playSfx("tap");
      setDrawerOpen((o) => !o);
      return;
    }
    if (tab.targetView) {
      handleSelect(tab.targetView);
    }
  };

  const cashDisplay = Math.round(
    counterCashBalance ?? workingCapitalBalance ?? 0,
  );

  const badgeForTab = (id: BottomBarTabId): number => {
    if (id === "orders") return activeOrders;
    if (id === "menu") return lowStockCount;
    return 0;
  };

  return (
    <div
      className={`fy-root min-h-dvh w-full ${isDark ? "fy-dark" : ""}`}
      data-staff-theme={theme}
      data-backoffice="true"
      data-v43-backdrop={isDark ? "true" : undefined}
    >
      {/* ── Top Header Bar (Auto-Compacting on Scroll + Logo + Write Status Badge + 5 Desktop Tabs + Gold Cash Capsule + เมนู 4×2) ── */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-all duration-150 ${
          isDark
            ? "border-[var(--jg-border)] bg-[var(--jg-shell)] text-[var(--jg-text-primary)]"
            : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)]"
        }`}
      >
        {activeChannel && (
          <div
            id="staff-channel-accent"
            data-channel={activeChannel.id}
            className="jg-channel-accent pointer-events-none absolute inset-x-0 bottom-0 h-[3px]"
            style={{ ["--jg-ch" as string]: activeChannel.color }}
            aria-hidden="true"
          />
        )}
        {!compactHeader && (
          <div className="pointer-events-none h-1.5 w-full overflow-hidden opacity-85" aria-hidden="true">
            <img
              src={BRAND_ASSETS.decor_staff.header_ribbon}
              alt=""
              width={1024}
              height={106}
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div
          className={`mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 transition-all duration-150 sm:px-5 lg:px-6 ${
            compactHeader ? "py-1" : "py-1.5"
          }`}
        >
          {/* Left: Brand Logo + Write Mode Status Badge */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelect("dash")}
              className="flex min-w-0 items-center gap-2 rounded-xl text-left transition active:scale-[0.98]"
            >
              <img
                src="/brand/logo-hd-2026/logo-clean-2026.webp"
                alt="JAGUAR SPK"
                width={678}
                height={255}
                decoding="async"
                className={`w-auto shrink-0 object-contain transition-all ${compactHeader ? "h-7" : "h-8"}`}
              />
              <div className="hidden min-w-0 lg:block">
                <p className="truncate text-xs font-extrabold tracking-tight">
                  JAGUAR SPK · Backoffice
                </p>
                {!compactHeader && (
                  <p
                    className={`truncate text-[10px] font-semibold ${
                      isDark ? "text-[#9AB0A8]" : "text-[#40544B]"
                    }`}
                  >
                    {isOwner ? "เจ้าของร้าน" : "พนักงานกะ"}{staffDisplayName ? ` · ${staffDisplayName}` : ""}
                  </p>
                )}
              </div>
            </button>

            <span
              id="staff-header-write-badge"
              role="status"
              aria-label={isWriteOn ? "โหมดบันทึกข้อมูลเปิดอยู่ (WRITE ON)" : "โหมดอ่านอย่างเดียว (READ ONLY)"}
              className={`inline-flex shrink-0 select-none items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-black tracking-tight sm:px-2 sm:text-[11px] ${
                isWriteOn
                  ? "border-[#A6FF00]/45 bg-[#A6FF00]/12 text-[#A6FF00]"
                  : "border-[#FF5A5F]/45 bg-[#FF5A5F]/12 text-[#FF5A5F]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${isWriteOn ? "bg-[#A6FF00] shadow-[0_0_8px_#A6FF00]" : "bg-[#FF5A5F]"}`}
              />
              {isWriteOn ? "WRITE ON" : "READ ONLY"}
            </span>

            {isWriteOn ? (
              <StatusPill
                status={syncState}
                id="staff-live-pill"
                className={syncState === "sync-error" ? "inline-flex" : "hidden sm:inline-flex"}
                onClick={
                  syncState === "sync-error"
                    ? () => void queryClient.invalidateQueries()
                    : undefined
                }
              />
            ) : (
              <StatusPill status="pin" label="READ ONLY" id="staff-live-pill" className="hidden sm:inline-flex" />
            )}
          </div>

          {/* Center: Desktop 5-Tab Pill Dock */}
          <nav
            aria-label="แถบเมนูหลัก 5 หมวด"
            className="hidden items-center gap-1 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-1 md:flex"
          >
            {PRIMARY_5_NAV.map((tab) => {
              const active = activeBottomTab === tab.id;
              const badge = badgeForTab(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  id={`staff-desktop-tab-${tab.id}`}
                  onClick={() => handleTabTap(tab)}
                  onPointerEnter={() => handlePrefetch(tab.targetView)}
                  onTouchStart={() => handlePrefetch(tab.targetView)}
                  aria-current={active ? "page" : undefined}
                  className={`jg-action-spring relative inline-flex min-h-8.5 items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold ${
                    active
                      ? isDark
                        ? "border border-[#00D4FF]/60 bg-gradient-to-r from-[#00D4FF]/20 to-[#00E676]/15 text-[#A6FF00] shadow-xs"
                        : "border border-[#059669]/45 bg-[#059669]/14 text-[#065F46]"
                      : isDark
                        ? "border border-transparent text-[#9AB0A8] hover:bg-white/5 hover:text-white"
                        : "border border-transparent text-[#40544B] hover:bg-black/5 hover:text-[#0B1114]"
                  }`}
                >
                  <StaffIcon
                    name={tab.staffIcon}
                    variant={tab.staffIconVariant}
                    size="sm"
                    className={`transition-transform ${active ? "scale-110" : ""}`}
                  />
                  <span className="whitespace-nowrap">{tab.label}</span>
                  {badge > 0 && (
                    <span className="ml-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[#FF3B5C] px-1 text-[10px] font-black text-white">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Gold Cash Capsule + Unified History Hub + Voice + Refresh + เมนู 4×2 Trigger */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <JaguarStaffProfileSwitcher
              isOwner={isOwner}
              staffName={staffName}
              onStaffNameChange={onStaffNameChange}
            />
            <button
              type="button"
              id="staff-gold-cash-capsule"
              onClick={() => {
                if (onOpenQuickWorkingCapital) {
                  onOpenQuickWorkingCapital();
                } else {
                  handleSelect("shift");
                }
              }}
              onPointerEnter={() => handlePrefetch("shift")}
              className="jg-gold-cash-pill jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold sm:min-h-8.5 sm:gap-1.5 sm:px-3 sm:text-xs"
              title="ยอดเงินสดเก๊ะ & กระเป๋าเงินร้าน"
            >
              <img
                src={BRAND_ASSETS.extra_ops.cash_in_hand}
                alt=""
                aria-hidden="true"
                width={18}
                height={18}
                decoding="async"
                className="size-3.5 shrink-0 object-contain sm:size-4"
              />
              <span className="hidden sm:inline">เงินสด</span>
              <AnimatedMoney value={cashDisplay} className="font-sans font-black" />
              <CyberSparkleGif size={12} className="hidden sm:block" />
            </button>

            {/* Staff transaction sounds (Web Audio chime + Thai speech): mute + volume */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                id="staff-sound-toggle"
                onClick={() => {
                  unlockSfx();
                  staffSound.toggleMuted();
                }}
                title={
                  staffSound.muted
                    ? "เสียงทำรายการปิดอยู่ (แตะเพื่อเปิด)"
                    : "เสียงทำรายการเปิดอยู่ (แตะเพื่อปิด)"
                }
                aria-label={staffSound.muted ? "เปิดเสียงทำรายการ" : "ปิดเสียงทำรายการ"}
                aria-pressed={!staffSound.muted}
                className={`jg-action-spring inline-flex size-8 items-center justify-center rounded-xl border sm:size-8.5 ${
                  staffSound.muted
                    ? "border-[var(--fy-border)] bg-[var(--fy-card)] opacity-75"
                    : "border-[#A6FF00]/45 bg-[#A6FF00]/12"
                }`}
              >
                <StaffIcon
                  name="ui-sound"
                  variant={staffSound.muted ? "solid" : "neon"}
                  size="sm"
                  className={staffSound.muted ? "opacity-45 grayscale" : ""}
                />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(staffSound.volume * 100)}
                disabled={staffSound.muted}
                onChange={(e) => staffSound.setVolume(Number(e.target.value) / 100)}
                aria-label="ระดับเสียงทำรายการ"
                title="ระดับเสียงทำรายการ"
                className="hidden w-14 accent-[#A6FF00] sm:block"
              />
            </div>

            <button
              type="button"
              id="staff-voice-toggle-btn"
              onClick={toggleVoice}
              title={
                voiceMuted
                  ? "เสียงผู้หญิงแจ้งเตือนปิดอยู่ (แตะเพื่อเปิด)"
                  : "เสียงผู้หญิงแจ้งเตือนเปิดอยู่ (แตะเพื่อปิด)"
              }
              aria-label={voiceMuted ? "เปิดเสียงผู้หญิงแจ้งเตือน" : "ปิดเสียงผู้หญิงแจ้งเตือน"}
              className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-xl border px-1.5 py-1 text-[11px] font-extrabold sm:min-h-8.5 sm:px-2 ${
                voiceMuted
                  ? "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] opacity-75"
                  : speakingText
                    ? "jg-voice-live-pill text-[#00E676]"
                    : "border-[#00E676]/45 bg-[#00E676]/12 text-[#00E676]"
              }`}
            >
              <JaguarIcon3D name="sound-alert-toggle" size="xs" alt="เสียง" className={voiceMuted ? "opacity-45 grayscale" : ""} />
              <span className="hidden 2xl:inline">{voiceMuted ? "ปิดเสียงพูด" : "เสียงพูด AI"}</span>
            </button>

            {onRefresh && (
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  onRefresh();
                }}
                aria-label="รีเฟรชข้อมูลหลังบ้าน"
                className="jg-action-spring inline-flex size-8 items-center justify-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] sm:size-8.5"
              >
                <JaguarIcon3D name="data-refresh-sync" size="xs" alt="รีเฟรช" className={loading ? "animate-spin" : ""} />
              </button>
            )}

          </div>
        </div>

        {/* Live Thai Female Voice Notification Equalizer Pill */}
        {speakingText && (
          <div
            id="staff-voice-speaking-banner"
            role="status"
            aria-live="polite"
            className="mx-auto max-w-[1440px] px-3 pb-1.5 sm:px-5 lg:px-6"
          >
            <div className="jg-voice-live-pill jg-pop-in flex items-center justify-between gap-2.5 rounded-xl px-3 py-1 text-xs font-extrabold">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                  <span className="jg-gif-eq-bar h-3.5 w-[2.5px] rounded-full bg-[#00E676]" />
                  <span className="jg-gif-eq-bar jg-gif-eq-bar-2 h-2.5 w-[2.5px] rounded-full bg-[#A6FF00]" />
                  <span className="jg-gif-eq-bar jg-gif-eq-bar-3 h-3.5 w-[2.5px] rounded-full bg-[#00D4FF]" />
                </span>
                <span className="truncate">เสียงแจ้งเตือน: “{speakingText}”</span>
              </div>
              <button
                type="button"
                onClick={() => announceVoice("pos_stamp_sale", { force: true, delayMs: 0 })}
                className="hidden shrink-0 rounded-lg border border-[#00E676]/40 bg-[#00E676]/15 px-2 py-0.5 text-[10px] font-black text-[#00E676] sm:inline-flex"
              >
                ฟังซ้ำ
              </button>
            </div>
          </div>
        )}

        {/* Subtle Cyber Header Divider Frame (Hidden when auto-compacted on scroll) */}
        {!compactHeader && (
          <div className="pointer-events-none h-1.5 w-full overflow-hidden opacity-75" aria-hidden="true">
            <img
              src={BRAND_ASSETS.decor_staff.divider}
              alt=""
              width={1024}
              height={56}
              loading="lazy"
              decoding="async"
              className="mx-auto h-full w-full max-w-[1440px] object-contain"
            />
          </div>
        )}

        {/* Optional contextual search bar */}
        {showSearch && onSearchChange && (
          <div className="mx-auto max-w-[1440px] px-3 pb-2 sm:px-5 lg:px-6">
            <label className="relative block">
              <img
                src={BRAND_ASSETS.extra_ops.search}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 object-contain opacity-85"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า, รหัสบิล, สมาชิก..."
                className="h-9 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] pr-3 pl-9.5 text-sm font-medium outline-none focus:border-[#00D4FF]/70"
              />
            </label>
          </div>
        )}
      </header>

      {/* ── Main Content Stage (1440x900 2-col ready, 390x844 overflow-x = 0) ── */}
      <main className="jg-safe-scroll-pad mx-auto w-full max-w-[1440px] px-3 pt-3 sm:px-5 sm:pt-4 lg:px-6 lg:pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {children}
      </main>

      {/* Global action FX bursts (menu keys editable via ACTION_KEY_FX) */}
      <JaguarActionFxLayer />

      {/* ── Mobile bottom dock: 5 slots with notched neon-green POS FAB in the center ── */}
      <div className="md:hidden">
        <Suspense fallback={null}>
          <JaguarCenterFabNavbar
            mode="staff"
            activeKey={activeBottomTab === "dash" ? "overview" : activeBottomTab}
            orderBadgeCount={activeOrders}
            onOpenActionSheet={() => {
              unlockSfx();
              playSfx("tap");
              playActionFx("menu");
              setDrawerOpen((o) => !o);
            }}
            onSelectTab={(slot) => {
              if (!(slot as { isCenterFab?: boolean }).isCenterFab) playActionFx(slot.key);
              const view: LegacyOwnerView | null =
                slot.key === "overview" ? "dash" : slot.key === "orders" ? "orders" : slot.key === "pos" ? "pos" : slot.key === "shift" ? "shift" : null;
              if (view) handleSelect(view);
            }}
          />
        </Suspense>
      </div>

      {/* ── เมนู: 3 groups × 3 actions (no repeated buttons) ── */}
      {(drawerOpen || sheetMounted) && (
        <Suspense fallback={null}>
          <JaguarStaffMenuSheet
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            headerNote={`${isOwner ? "เจ้าของร้าน" : "พนักงานกะ"}${staffDisplayName ? ` · ${staffDisplayName}` : ""}${safeBalance !== undefined ? ` · เซฟ ฿${Math.round(safeBalance).toLocaleString("th-TH")}` : ""}`}
            onSelectAction={(key) => {
              unlockSfx();
              playSfx("tap");
              playActionFx(key);
              switch (key) {
                case "pos-new":
                  return handleSelect("pos");
                case "qr-scan":
                  return handleSelect("ledger", "jg-open-slip-ocr");
                case "check-orders":
                  return handleSelect("orders");
                case "shift-close":
                  return handleSelect("shift");
                case "expense":
                  return handleSelect("ledger", "jg-focus-expense");
                case "safe-drawer":
                  return handleSelect("vault");
                case "stock-count":
                  return handleSelect("stock");
                case "jg01-recipe":
                  return handleSelect("boil");
                case "telegram-alert":
                  return handleSelect("bot");
              }
            }}
            footer={
              <div className="mt-3 grid gap-2 border-t border-white/10 pt-3 text-white">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    id="drawer-btn-export-csv"
                    onClick={() => handleSelect("ledger", "jg-export-ledger-csv")}
                    className="inline-flex min-h-9 items-center rounded-xl border border-[#FFC400]/40 bg-[#FFC400]/10 px-2.5 text-xs font-extrabold text-[#FFC400]"
                  >
                    ส่งออก CSV
                  </button>
                  <button
                    type="button"
                    id="drawer-btn-manage-menu"
                    onPointerEnter={() => handlePrefetch("menu")}
                    onClick={() => handleSelect("menu")}
                    className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#A6FF00]/40 bg-[#A6FF00]/10 px-2.5 text-xs font-extrabold text-[#A6FF00]"
                  >
                    <Pencil size={12} /> แก้ไข/ลบเมนูสินค้า
                  </button>
                  {onToggleTheme && (
                    <button
                      type="button"
                      id="staff-theme-toggle"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        onToggleTheme();
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 text-xs font-bold"
                    >
                      {isDark ? <Sun size={13} className="text-[#FFC400]" /> : <Moon size={13} className="text-[#059669]" />}
                      <span>{isDark ? "โหมดสว่าง" : "โหมดมืด"}</span>
                    </button>
                  )}
                  {onToggleSound && (
                    <button
                      type="button"
                      id="admin-sfx-toggle"
                      onClick={onToggleSound}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 text-xs font-bold"
                    >
                      {soundOn ? <Volume2 size={13} className="text-[#00E676]" /> : <VolumeX size={13} className="opacity-60" />}
                      <span>{soundOn ? "เสียงเปิด" : "เสียงปิด"}</span>
                    </button>
                  )}
                  <Link
                    to="/"
                    className="inline-flex min-h-9 items-center rounded-xl border border-white/15 bg-white/[0.06] px-2.5 text-xs font-bold opacity-90"
                  >
                    หน้าร้าน (/)
                  </Link>
                  <button
                    type="button"
                    id="staff-logout-btn"
                    onClick={() => {
                      setDrawerOpen(false);
                      onLogout();
                    }}
                    className="inline-flex min-h-9 items-center rounded-xl border border-[#FF5A5F]/45 bg-[#FF5A5F]/15 px-2.5 text-xs font-extrabold text-[#FF5A5F]"
                  >
                    ล็อกกะ
                  </button>
                </div>
                <div
                  id="staff-smart-scroll-menu"
                  className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-2"
                  aria-label="เลื่อนอัจฉริยะข้ามหมวด"
                >
                  <span className="inline-flex items-center gap-1 px-1 text-[11px] font-black text-white/60">
                    <Compass size={12} /> เลื่อนอัจฉริยะ
                  </span>
                  <button
                    type="button"
                    id="staff-scroll-top-btn"
                    onClick={() => jumpTo("top")}
                    className="inline-flex min-h-7.5 items-center gap-1 rounded-full border border-[#FFC400]/45 bg-[#FFC400]/12 px-2.5 py-0.5 text-[11px] font-extrabold text-[#FFC400]"
                  >
                    <ArrowUp size={12} /> บนสุด
                  </button>
                  {landmarks.map((lm) => (
                    <button
                      key={lm.label}
                      type="button"
                      onClick={() => jumpTo(lm.el)}
                      className="inline-flex min-h-7.5 items-center rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold hover:border-[#00E676]/60"
                    >
                      {lm.label}
                    </button>
                  ))}
                </div>
              </div>
            }
          />
        </Suspense>
      )}
    </div>
  );
}
