import React, { type ReactNode } from "react";
import {
  STAFF_ACTION_SHEET_3_GROUPS,
  JAGUAR_TONE_STYLES,
} from "../../lib/asset-map";
import { JaguarIcon3D } from "./jaguar-icon-3d";

export interface JaguarBottomActionSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectAction: (actionKey: string) => void;
  /** Slim utility footer (theme / sound / storefront / smart-jump). */
  footer?: ReactNode;
  headerNote?: string;
}

/**
 * Locked Staff 3-Group Spring Bottom Action Sheet (9 Core Actions · Zero Duplicate Buttons · Zero Black Boxes)
 */
export function JaguarBottomActionSheet({
  open,
  onClose,
  onSelectAction,
  footer,
  headerNote,
}: JaguarBottomActionSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--jg-canvas)]/70 backdrop-blur-sm"
      id="staff-menu-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="เมนูจัดการระบบหลังร้าน"
      onClick={onClose}
    >
      <div
        id="staff-channel-grid" className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto overscroll-contain rounded-t-[28px] border-t border-[var(--jg-border)] bg-[var(--jg-card)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_48px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle & Header */}
        <div className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-[var(--jg-card-elevated)]" />
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-[var(--jg-text-primary)]">
              เมนูระบบหลังร้าน · JAGUAR SPK
            </h2>
            <p className="text-xs text-[var(--jg-text-secondary)]">
              {headerNote ?? "แยก 3 หมวดหลัก (9 คำสั่งด่วน ไม่มีปุ่มซ้ำ)"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดเมนู"
            className="rounded-full border border-[var(--jg-border)] bg-[var(--jg-card-elevated)] px-3 py-1 text-xs font-bold text-[var(--jg-text-secondary)] hover:bg-[var(--jg-card-elevated)]"
          >
            ปิด
          </button>
        </div>

        {/* 3 Semantic Groups x 3 Tiles = 9 Core Actions */}
        <div className="space-y-3">
          {STAFF_ACTION_SHEET_3_GROUPS.map((group) => {
            const toneStyle = JAGUAR_TONE_STYLES[group.tone];
            return (
              <section
                key={group.groupKey}
                className="rounded-2xl border border-[var(--jg-border)] bg-[var(--jg-card-elevated)] p-2.5"
              >
                <div className="mb-2 flex items-center gap-1.5 px-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: toneStyle.hex }}
                    aria-hidden="true"
                  />
                  <h3 className={`text-xs font-extrabold tracking-wide ${toneStyle.textClass}`}>
                    {group.titleTh}
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {group.items.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      id={`menu-tile-${item.key}`}
                      onClick={() => {
                        onSelectAction(item.key);
                        onClose();
                      }}
                      className="flex min-w-0 flex-col items-center rounded-2xl border border-[var(--jg-border)] bg-[var(--jg-card-elevated)] px-2 py-2.5 text-center transition-transform active:scale-95 hover:border-[var(--jg-border)] hover:bg-[var(--jg-card-elevated)]"
                    >
                      <JaguarIcon3D
                        name={item.icon}
                        size={38}
                        variant="glass-well"
                        alt=""
                      />
                      <span className="mt-1.5 line-clamp-1 text-xs font-bold leading-tight text-[var(--jg-text-primary)]">
                        {item.labelTh}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-[10px] leading-tight text-[var(--jg-text-secondary)]">
                        {item.sublabelTh}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        {footer}
      </div>
    </div>
  );
}

export default JaguarBottomActionSheet;
