import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, RefreshCw, Share2, Sparkles, X } from "lucide-react";
import { staffLookup } from "@/lib/loyalty-api";
import { playSfx } from "@/lib/sfx";
import {
  canCopyPngToClipboard,
  copyPngToClipboard,
  downloadPngBlob,
  renderVipSlipCardPng,
  shareOrDownloadPng,
  type RenderedVipSlip,
  type VipSlipCardData,
} from "@/lib/vip-slip-card";

export type VipSlipToast = { msg: string; error?: boolean } | null;

export interface VipSlipModalProps {
  data: VipSlipCardData | null;
  token?: string;
  onClose: () => void;
  setToast?: (t: VipSlipToast) => void;
}

export function VipSlipModal({ data, token, onClose, setToast }: VipSlipModalProps) {
  const [activeData, setActiveData] = useState<VipSlipCardData | null>(data);
  const [rendered, setRendered] = useState<RenderedVipSlip | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [renderNonce, setRenderNonce] = useState(0);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState<"share" | "download" | "copy" | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const [canCopy, setCanCopy] = useState(false);
  const fanfarePlayedRef = useRef(false);
  const lookupSeqRef = useRef(0);
  const copiedTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isOpen = data !== null;

  // Sync incoming data prop when modal opens or switches to a different bill.
  useEffect(() => {
    lookupSeqRef.current += 1;
    setLookupBusy(false);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = null;
    }
    setActiveData(data);
    setRenderError(null);
    setCopiedImg(false);
    fanfarePlayedRef.current = false;
  }, [data]);

  // Invalidate in-flight lookups and clear pending timers on unmount.
  useEffect(() => {
    return () => {
      lookupSeqRef.current += 1;
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  // Client-only clipboard capability check (prevents SSR hydration mismatch).
  useEffect(() => {
    setCanCopy(canCopyPngToClipboard());
  }, []);

  // Lock body scroll, move initial focus into dialog, & wire Escape + Tab focus trap while modal is visible.
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusSelector =
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusTimer = window.setTimeout(() => {
      const root = dialogRef.current;
      if (!root) return;
      const first = Array.from(root.querySelectorAll<HTMLElement>(focusSelector)).find(
        (el) => el.getClientRects().length > 0,
      );
      (first ?? root).focus({ preventScroll: true });
    }, 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        playSfx("tap");
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab") {
        const root = dialogRef.current;
        if (!root) return;
        const items = Array.from(root.querySelectorAll<HTMLElement>(focusSelector)).filter(
          (el) => el.getClientRects().length > 0,
        );
        if (items.length === 0) {
          e.preventDefault();
          root.focus();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!active || !root.contains(active) || active === root) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  // Render Canvas 2D PNG and cleanly manage/revoke Object URL lifecycle.
  useEffect(() => {
    if (!activeData) {
      setRendered(null);
      setPreviewUrl(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setRendering(true);
    setRenderError(null);

    void renderVipSlipCardPng(activeData)
      .then((res) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(res.blob);
        setRendered(res);
        setPreviewUrl(createdUrl);
        if (!fanfarePlayedRef.current) {
          fanfarePlayedRef.current = true;
          playSfx("vipFanfare");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setRendered(null);
        setPreviewUrl(null);
        setRenderError(err instanceof Error ? err.message : "สร้างการ์ดสลิปไม่สำเร็จ");
        playSfx("error");
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [activeData, renderNonce]);

  if (!data || !activeData) return null;

  const lookupCode = (activeData.memberQuery || activeData.customerPhone || activeData.customerName || "").trim();
  const canEnrichMember =
    Boolean(token && lookupCode) &&
    activeData.kratomPoints == null &&
    activeData.cannabisPoints == null;

  const handleEnrichMember = async () => {
    if (!token || !lookupCode || lookupBusy) return;
    const seq = ++lookupSeqRef.current;
    playSfx("tap");
    setLookupBusy(true);
    try {
      const member = await staffLookup({ data: { token, code: lookupCode } });
      if (lookupSeqRef.current !== seq) return;
      setActiveData((prev) =>
        prev
          ? {
              ...prev,
              customerName: member.nickname ?? member.memberCode ?? prev.customerName,
              customerPhone: member.phone ?? prev.customerPhone,
              memberQrKey: member.qrKey ?? prev.memberQrKey,
              kratomPoints: member.balances.kratom,
              cannabisPoints: member.balances.cannabis,
            }
          : prev,
      );
      playSfx("stamp");
      setToast?.({ msg: `ดึงแต้มสมาชิกล่าสุด (${member.memberCode}) สำเร็จ` });
    } catch (err) {
      if (lookupSeqRef.current !== seq) return;
      playSfx("error");
      setToast?.({
        msg: err instanceof Error ? err.message : "ไม่พบข้อมูลสมาชิกสำหรับดึงแต้ม",
        error: true,
      });
    } finally {
      if (lookupSeqRef.current === seq) {
        setLookupBusy(false);
      }
    }
  };

  const handleShare = async () => {
    if (!rendered || actionBusy) return;
    setActionBusy("share");
    try {
      const title = `การ์ดสลิป VIP #${activeData.orderCode} · JAGUAR SPK`;
      const text = `ขอบคุณที่อุดหนุน JAGUAR SPK ยอดสุทธิ ฿${activeData.total.toLocaleString("th-TH")}`;
      const res = await shareOrDownloadPng(rendered.blob, rendered.filename, title, text);
      if (res.outcome === "shared") {
        playSfx("vipFanfare");
        setToast?.({ msg: "แชร์การ์ดสลิป VIP เรียบร้อยแล้ว" });
      } else if (res.outcome === "downloaded") {
        playSfx("vipFanfare");
        setToast?.({ msg: "บันทึกการ์ดสลิป VIP เป็น PNG แล้ว" });
      }
      // outcome === "cancelled" (AbortError) stays completely silent.
    } catch {
      playSfx("error");
      setToast?.({ msg: "ไม่สามารถแชร์การ์ดสลิปได้ ลองกดบันทึกรูป PNG", error: true });
    } finally {
      setActionBusy(null);
    }
  };

  const handleDownload = () => {
    if (!rendered || actionBusy) return;
    setActionBusy("download");
    try {
      downloadPngBlob(rendered.blob, rendered.filename);
      playSfx("save");
      setToast?.({ msg: `บันทึกรูป ${rendered.filename} แล้ว` });
    } catch {
      playSfx("error");
      setToast?.({ msg: "บันทึกรูปไม่สำเร็จ", error: true });
    } finally {
      setActionBusy(null);
    }
  };

  const handleCopy = async () => {
    if (!rendered || actionBusy) return;
    setActionBusy("copy");
    try {
      await copyPngToClipboard(rendered.blob);
      playSfx("save");
      setCopiedImg(true);
      setToast?.({ msg: "คัดลอกรูปการ์ดสลิปแล้ว วางส่งลูกค้าใน LINE ได้เลย" });
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedImg(false);
      }, 2000);
    } catch {
      playSfx("error");
      setToast?.({ msg: "คัดลอกรูปไม่สำเร็จ กรุณากดบันทึกรูป PNG แทน", error: true });
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fy-dark jg-overlay-scrim fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-xs sm:p-5 outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-slip-modal-title"
      id="vip-slip-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          playSfx("tap");
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-amber-400/45 bg-gradient-to-b from-[#081c12] via-[#0a1711] to-[#121007] text-white shadow-2xl shadow-black/70">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-amber-400/80 bg-black/50 p-1 shadow-[0_0_12px_rgba(245,158,11,0.3)]">
              <img src="/brand/v4/png/128/member-card.png" alt="" className="size-full object-contain" />
            </span>
            <div className="min-w-0">
              <h2
                id="vip-slip-modal-title"
                className="truncate font-display text-sm font-black italic tracking-wide text-amber-300 sm:text-base"
              >
                การ์ดสลิปลูกค้า VIP (PNG)
              </h2>
              <p className="truncate font-sans tabular-nums text-[11px] text-emerald-300/85">
                #{activeData.orderCode}
                {rendered ? ` · ${rendered.width}×${rendered.height} px` : " · กำลังเตรียมภาพความคมชัดสูง"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playSfx("tap");
              onClose();
            }}
            aria-label="ปิดหน้าต่างการ์ดสลิป"
            id="vip-slip-close"
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/6 text-amber-100 transition hover:border-emerald-400/45 hover:bg-emerald-500/18 hover:text-white active:scale-95"
          >
            <X size={18} />
          </button>
        </div>

        {/* Optional Member Live-Balance Enrichment Bar */}
        {canEnrichMember && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 bg-emerald-950/60 px-4 py-2 text-xs">
            <span className="text-emerald-200/90">
              พบข้อมูลสมาชิก <b className="text-amber-300">{lookupCode}</b> — ดึงแถบแต้ม 10 ช่องลงการ์ดได้
            </span>
            <button
              type="button"
              disabled={lookupBusy}
              onClick={() => void handleEnrichMember()}
              id="vip-slip-enrich-member"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-400/15 px-3 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/25 active:scale-95 disabled:opacity-50"
            >
              {lookupBusy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              ดึงแต้มสมาชิกล่าสุด
            </button>
          </div>
        )}

        {/* Preview Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
          {rendering ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center gap-3 rounded-2xl border border-amber-400/20 bg-black/35 p-6 text-center">
              <Loader2 size={30} className="animate-spin text-amber-300" />
              <p className="font-display text-sm font-bold text-amber-100">กำลังวาดการ์ดสลิป VIP ความคมชัด 1080px...</p>
              <p className="text-xs text-emerald-300/75">กำลังโหลดฟอนต์ไทย ตราประทับ และคิวอาร์โค้ด</p>
            </div>
          ) : renderError ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/30 p-6 text-center">
              <p className="text-sm font-bold text-rose-200">{renderError}</p>
              <button
                type="button"
                onClick={() => {
                  playSfx("tap");
                  setRenderNonce((n) => n + 1);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/60 bg-amber-400/15 px-4 text-xs font-extrabold text-amber-200"
              >
                <RefreshCw size={14} /> ลองสร้างใหม่อีกครั้ง
              </button>
            </div>
          ) : previewUrl ? (
            <div className="grid grid-cols-1 min-w-0 gap-2">
              <div className="overflow-hidden rounded-2xl border border-amber-400/35 bg-black/50 shadow-lg">
                <img
                  src={previewUrl}
                  alt={`การ์ดสลิปลูกค้า VIP เลขที่ ${activeData.orderCode}`}
                  id="vip-slip-preview-img"
                  className="mx-auto block h-auto w-full max-w-[420px] select-auto"
                />
              </div>
              <p className="text-center text-[11px] text-emerald-200/75">
                บนมือถือสามารถกดค้างที่รูปเพื่อบันทึกลงอัลบั้ม หรือกดปุ่มแชร์ด้านล่างส่งเข้า LINE ได้ทันที
              </p>
            </div>
          ) : null}
        </div>

        {/* Action Footer (>= 44px touch targets) */}
        <div className="grid grid-cols-1 min-w-0 gap-2 border-t border-amber-400/25 bg-black/45 p-3.5 sm:p-4">
          <button
            type="button"
            disabled={!rendered || rendering || actionBusy !== null}
            onClick={() => void handleShare()}
            id="vip-slip-share-btn"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 text-sm font-black text-zinc-950 shadow-md shadow-amber-500/25 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-45"
          >
            {actionBusy === "share" ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
            แชร์ส่งลูกค้า (LINE / Share)
          </button>

          <div className={`grid gap-2 ${canCopy ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              type="button"
              disabled={!rendered || rendering || actionBusy !== null}
              onClick={handleDownload}
              id="vip-slip-download-btn"
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95 disabled:opacity-45"
            >
              <Download size={15} /> บันทึกรูป PNG
            </button>

            {canCopy && (
              <button
                type="button"
                disabled={!rendered || rendering || actionBusy !== null}
                onClick={() => void handleCopy()}
                id="vip-slip-copy-btn"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-white/8 px-3 text-xs font-extrabold text-amber-100 transition hover:bg-white/15 active:scale-95 disabled:opacity-45"
              >
                {copiedImg ? <Check size={15} className="text-emerald-300" /> : <Copy size={15} />}
                {copiedImg ? "คัดลอกรูปแล้ว!" : "คัดลอกรูป"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
