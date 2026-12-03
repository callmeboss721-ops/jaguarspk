import { useEffect, useState } from "react";
import { Download, Share, Smartphone, Sparkles, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "jg-pwa-dismiss-at";
const DISMISS_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

/** Shared hook so both header button & popup stay in sync. */
export function usePwaInstall() {
  const [standalone, setStandalone] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const inApp = isStandaloneMode();
    setStandalone(inApp);
    setIos(isIosSafari());
    setOnline(navigator.onLine);
    if (inApp) document.documentElement.setAttribute("data-pwa", "standalone");

    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setStandalone(true);
      setDeferred(null);
      document.documentElement.setAttribute("data-pwa", "standalone");
    };
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);

    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const triggerNativeInstall = async () => {
    if (!deferred) return false;
    await deferred.prompt();
    const res = await deferred.userChoice;
    if (res.outcome === "accepted") {
      setStandalone(true);
      setDeferred(null);
      return true;
    }
    return false;
  };

  return { standalone, deferred, ios, online, triggerNativeInstall };
}

export function InstallAppPrompt({
  forceOpen,
  onCloseForce,
}: {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}) {
  const { standalone, deferred, ios, online, triggerNativeInstall } = usePwaInstall();
  const [open, setOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Auto-popup immediately in browser (unless already installed or recently dismissed)
  useEffect(() => {
    if (standalone) return;
    try {
      const last = Number(localStorage.getItem(DISMISS_KEY) ?? "0");
      if (last && Date.now() - last < DISMISS_TTL_MS) return;
    } catch {
      /* ignore */
    }
    const t = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(t);
  }, [standalone]);

  const visible = !standalone && (open || Boolean(forceOpen));

  const dismiss = () => {
    setOpen(false);
    setShowGuide(false);
    onCloseForce?.();
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  };

  const handleInstall = async () => {
    if (deferred) {
      const ok = await triggerNativeInstall();
      if (ok) dismiss();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {/* Offline status pill (especially useful in installed standalone app) */}
      {!online && (
        <div
          role="status"
          className="fixed left-1/2 top-18 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400/60 bg-[#051a0f] px-4 py-1.5 text-xs font-bold text-amber-300 shadow-xl"
        >
          <WifiOff size={14} /> ขาดการเชื่อมต่อเน็ต · รอเชื่อมต่ออัตโนมัติ
        </div>
      )}

      {/* Immediate Install-to-Home-Screen Popup Banner */}
      {visible && (
        <div
          role="dialog"
          aria-label="ติดตั้งแอป JAGUAR SPK ลงหน้าจอ"
          className="pwa-banner fixed inset-x-3 bottom-22 z-50 mx-auto max-w-md rounded-2xl border border-amber-400/60 bg-[#061f12] p-3.5 shadow-[0_18px_40px_rgb(0_0_0/0.82)] sm:bottom-6"
          id="pwa-install-banner"
        >
          <div className="flex items-start gap-3">
            <img
              src="/apple-touch-icon.png"
              alt="JAGUAR SPK App"
              className="size-12 shrink-0 rounded-xl border border-amber-400/50 object-cover shadow"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                  <Sparkles size={10} /> APP VERSION
                </span>
                <span className="text-[10px] font-semibold text-emerald-300">เปิดไว · ลื่นกว่า</span>
              </div>
              <p className="mt-0.5 font-display text-sm font-extrabold text-ink">ติดตั้ง JAGUAR SPK ลงหน้าจอ</p>
              <p className="text-[11px] leading-snug text-muted">
                เปิดเต็มจอเหมือนแอปจริง เข้าบัตรสะสมแต้ม &amp; สั่งดึกได้ใน 1 แตะ
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="ปิดหน้าต่างติดตั้ง"
              className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-ink/80 hover:bg-white/20"
              id="pwa-install-close"
            >
              <X size={14} />
            </button>
          </div>

          {!showGuide ? (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => void handleInstall()}
                className="btn btn-primary !min-h-10 flex-1 !text-xs"
                id="pwa-install-cta"
              >
                <Download size={15} /> {ios ? "วิธีเพิ่มลงหน้าจอ iPhone" : "ติดตั้งลงหน้าจอทันที"}
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="btn btn-ghost !min-h-10 !px-3 !text-xs"
              >
                ไว้ทีหลัง
              </button>
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-emerald-400/30 bg-black/35 p-2.5 text-xs text-emerald-50">
              {ios ? (
                <ol className="space-y-1">
                  <li className="flex items-center gap-1.5">
                    <Share size={13} className="shrink-0 text-amber-300" />
                    <span>1. แตะปุ่ม <b>แชร์ (Share)</b> ด้านล่างของ Safari</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Smartphone size={13} className="shrink-0 text-em-hi" />
                    <span>2. เลือก <b>&ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo;</b> แล้วกด <b>เพิ่ม</b></span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-1">
                  <li>1. แตะปุ่มเมนู <b>⋮</b> มุมบนขวาของเบราว์เซอร์</li>
                  <li>2. เลือก <b>&ldquo;ติดตั้งแอป&rdquo;</b> หรือ <b>&ldquo;เพิ่มลงในหน้าจอหลัก&rdquo;</b></li>
                </ol>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
