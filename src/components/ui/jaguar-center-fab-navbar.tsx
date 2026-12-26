import React from "react";
import { playActionFx } from "@/lib/jaguar-action-fx";
import {
  STAFF_CENTER_FAB_NAV_ITEMS,
  MEMBER_CENTER_FAB_NAV_ITEMS,
  type JaguarNavSlot,
} from "../../lib/asset-map";
import { JaguarIcon3D } from "./jaguar-icon-3d";
import { StaffIcon } from "@/components/staff/StaffIcon";

export interface JaguarCenterFabNavbarProps {
  mode: "staff" | "member";
  activeKey: string;
  orderBadgeCount?: number;
  cartBadgeCount?: number;
  onSelectTab: (slot: JaguarNavSlot) => void;
  onOpenActionSheet?: () => void;
  className?: string;
}

/**
 * Locked 5-Slot Notched Glassmorphic Center FAB Bottom Dock (390px Mobile-First)
 * Strictly separates `/staff` (Neon-Lime POS Center FAB) from `/` (Royal-Gold Cart Center FAB).
 */
export function JaguarCenterFabNavbar({
  mode,
  activeKey,
  orderBadgeCount = 0,
  cartBadgeCount = 0,
  onSelectTab,
  onOpenActionSheet,
  className = "",
}: JaguarCenterFabNavbarProps) {
  const slots = mode === "staff" ? STAFF_CENTER_FAB_NAV_ITEMS : MEMBER_CENTER_FAB_NAV_ITEMS;

  return (
    <nav
      id={mode === "staff" ? "staff-bottom-tabbar" : undefined}
      aria-label={mode === "staff" ? "แถบนำทางพนักงาน" : "แถบนำทางหน้าร้าน"}
      className={`fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[430px] px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none ${mode === "staff" ? "jg-bottom-nav" : ""} ${className}`.trim()}
    >
      <div className={`pointer-events-auto relative grid grid-cols-5 items-end rounded-[22px] px-1.5 pb-1.5 pt-2 backdrop-blur-2xl ${
        mode === "staff"
          ? "border-0 bg-transparent shadow-none"
          : "border border-emerald-300/[0.16] bg-[linear-gradient(180deg,rgba(12,27,20,0.96),rgba(5,11,8,0.98))] shadow-[0_-8px_32px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.14)]"
      }`}>
        {slots.map((slot) => {
          const isActive = activeKey === slot.key;

          if (slot.isCenterFab) {
            const fabCount = mode === "member" ? cartBadgeCount : 0;
            return (
              <div key={slot.key} className="relative flex flex-col items-center justify-end">
                <button
                  type="button"
                  id={mode === "staff" ? `staff-bottom-tab-${slot.key}` : undefined}
                  onClick={(e) => {
                    playActionFx(slot.key, { x: e.clientX, y: e.clientY, durationMs: 520 });
                    onSelectTab(slot);
                  }}
                  aria-label={slot.labelTh}
                  aria-current={isActive ? "page" : undefined}
                  data-jg-fx={slot.key}
                  className="group relative -mt-8 flex flex-col items-center focus:outline-none jg-fab-bounce"
                >
                  <span
                    className={`relative rounded-full p-1 ${
                      mode === "staff"
                        ? "bg-[var(--jg-canvas)] ring-2 ring-[var(--jg-border-strong)]"
                        : "bg-[#050816]/90 ring-2 ring-white/[0.12]"
                    }`}
                  >
                    <JaguarIcon3D
                      name={slot.icon}
                      size={52}
                      variant="fab-orb"
                      active={isActive}
                      priority
                    />
                    {fabCount > 0 && (
                      <span className="absolute -right-1 -top-1 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#FF453A] px-1.5 py-0.5 font-mono text-[11px] font-extrabold leading-none text-white shadow-md">
                        {fabCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={`mt-1 text-[11px] font-extrabold tracking-tight ${
                      mode === "staff"
                        ? "text-[var(--jg-pos-emerald)]"
                        : "text-[var(--jg-safe-gold)]"
                    }`}
                  >
                    {slot.labelTh}
                  </span>
                </button>
              </div>
            );
          }

          const showOrdersBadge = slot.key === "orders" && orderBadgeCount > 0;

          return (
            <button
              key={slot.key}
              type="button"
              id={mode === "staff" ? `staff-bottom-tab-${slot.key === "overview" ? "dash" : slot.key}` : undefined}
              onClick={() => {
                if (slot.isActionSheetTrigger && onOpenActionSheet) {
                  onOpenActionSheet();
                } else {
                  onSelectTab(slot);
                }
              }}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl py-1 transition-colors ${
                isActive
                  ? mode === "staff"
                    ? "bg-[var(--jg-card-elevated)] text-[var(--jg-pos-emerald)]"
                    : "bg-white/[0.08] text-[#A6FF00]"
                  : mode === "staff"
                    ? "text-[var(--jg-text-secondary)] hover:text-[var(--jg-text-primary)]"
                    : "text-white/70 hover:text-white"
              }`}
            >
              <span className="relative inline-flex">
                {mode === "staff" && slot.key === "overview" ? (
                  <StaffIcon name="award-2026" variant="gold" size="md" />
                ) : (
                  <JaguarIcon3D
                    name={slot.icon}
                    size={26}
                    alt=""
                    active={isActive}
                    glow={isActive}
                  />
                )}
                {showOrdersBadge && (
                  <span className="absolute -right-2 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#0088FF] px-1 py-0.5 font-mono text-[10px] font-extrabold leading-none text-white">
                    {orderBadgeCount}
                  </span>
                )}
              </span>
              <span className="text-center text-[10.5px] font-semibold leading-tight">
                {slot.labelTh}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default JaguarCenterFabNavbar;
