import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls, useReducedMotion, type PanInfo, type Variants } from "motion/react";

export const SHEET_SPRING = { type: "spring", stiffness: 500, damping: 34 } as const;
/** Close when dragged further than this (px) or flicked faster than DISMISS_VELOCITY. */
export const DISMISS_OFFSET = 110;
export const DISMISS_VELOCITY = 600;

/** 35ms cascade for grid children inside the sheet. */
export const sheetGridVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.06 } },
};
export const sheetItemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: SHEET_SPRING },
};

interface JaguarBottomActionSheetProps {
  open: boolean;
  onClose: () => void;
  id?: string;
  ariaLabel: string;
  light?: boolean;
  children: ReactNode;
}

function CrownEmblem() {
  return (
    <svg viewBox="0 0 48 32" width="44" height="30" aria-hidden="true">
      <defs>
        <linearGradient id="jg-sheet-crown-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE58A" />
          <stop offset="0.55" stopColor="#FFC400" />
          <stop offset="1" stopColor="#B47800" />
        </linearGradient>
      </defs>
      <path
        d="M5 26 L3 8 L14 16 L24 3 L34 16 L45 8 L43 26 Z"
        fill="url(#jg-sheet-crown-g)"
        stroke="#FFE9A8"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="5" y="26" width="38" height="4" rx="1.5" fill="#B47800" />
      <circle cx="24" cy="18" r="2.6" fill="#00B14F" stroke="#A6FF00" strokeWidth="0.8" />
      <circle cx="13" cy="21" r="1.6" fill="#FFF3C4" />
      <circle cx="35" cy="21" r="1.6" fill="#FFF3C4" />
    </svg>
  );
}

/**
 * Thumb-zone action sheet: spring {500, 34}, drag-to-dismiss from the grab bar,
 * frosted header with a gold crown. Animates transform/opacity only.
 */
export default function JaguarBottomActionSheet({
  open,
  onClose,
  id,
  ariaLabel,
  light = false,
  children,
}: JaguarBottomActionSheetProps) {
  const controls = useDragControls();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > DISMISS_OFFSET || info.velocity.y > DISMISS_VELOCITY) onClose();
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="jg-sheet-backdrop"
          className="jg-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      {open && (
        <div
          key="jg-sheet-wrap"
          className={`jg-sheet-wrap ${light ? "" : "fy-dark"}`}
          id={id}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className={`jg-sheet ${light ? "fy-root-light-sheet" : "text-[#F1F6F4]"}`}
            data-sheet="open"
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%" }}
            transition={reduce ? { duration: 0 } : SHEET_SPRING}
            drag="y"
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={onDragEnd}
          >
            <div
              className="jg-sheet-grab"
              data-sheet-grab="true"
              onPointerDown={(e) => controls.start(e)}
            >
              <span className="jg-sheet-handle" aria-hidden="true" />
              <span className="jg-sheet-crown">
                <CrownEmblem />
              </span>
            </div>
            <div className="jg-sheet-body">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
