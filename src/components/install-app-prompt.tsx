import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Check, Copy, Download, ExternalLink, Share, Smartphone, Sparkles, WifiOff, X } from "lucide-react";
import { AGE_OK_EVENT, AGE_OK_KEY } from "@/components/age-gate";
import { isBackofficePath } from "@/components/staff-gate";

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

function detectEnv() {
  if (typeof navigator === "undefined") {
    return { ios: false, android: false, inAppName: null as string | null, isLine: false };
  }
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua);
  const android = /Android/i.test(ua);
  const isLine = /\bLine\//i.test(ua);
  const inAppName = isLine
    ? "LINE"
    : /FBAN|FBAV|FB_IAB/i.test(ua)
      ? "Facebook"
      : /Instagram/i.test(ua)
        ? "Instagram"
        : /BytedanceWebview|musical_ly|TikTok/i.test(ua)
          ? "TikTok"
          : /MicroMessenger/i.test(ua)
            ? "WeChat"
            : null;
  return { ios, android, inAppName, isLine };
}

/** Shared hook so both header button & popup stay in sync. */
export function usePwaInstall() {
  const [standalone, setStandalone] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [env, setEnv] = useState(() => ({ ios: false, android: false, inAppName: null as string | null, isLine: false }));
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const inApp = isStandaloneMode();
    setStandalone(inApp);
    setEnv(detectEnv());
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

  return { standalone, deferred, ...env, online, triggerNativeInstall };
}

export function InstallAppPrompt({
  forceOpen,
  onCloseForce,
}: {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isUtilityRoute = isBackofficePath(path) || path.startsWith("/qr");
  const { standalone, deferred, ios, android, inAppName, isLine, online, triggerNativeInstall } = usePwaInstall();
  const [ageOk, setAgeOk] = useState(false);
  const [open, setOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Wait until AgeGate has been accepted so the two dialogs never collide
  useEffect(() => {
    try {
      if (localStorage.getItem(AGE_OK_KEY) === "1") {
        setAgeOk(true);
        return;
      }
    } catch {
      /* ignore */
    }
    const onAgeOk = () => setAgeOk(true);
    window.addEventListener(AGE_OK_EVENT, onAgeOk);
    return () => window.removeEventListener(AGE_OK_EVENT, onAgeOk);
  }, []);

  // Auto-popup in customer browser only after AgeGate is accepted (skip on backoffice & /qr)
  useEffect(() => {
    if (standalone || isUtilityRoute || !ageOk) return;
    try {
      const last = Number(localStorage.getItem(DISMISS_KEY) ?? "0");
      if (last && Date.now() - last < DISMISS_TTL_MS) return;
    } catch {
      /* ignore */
    }
    const t = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(t);
  }, [standalone, isUtilityRoute, ageOk]);

  const visible = !standalone && ((open && !isUtilityRoute) || Boolean(forceOpen));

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

  const openExternalBrowser = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    // LINE official external browser escape
    if (isLine) {
      url.searchParams.set("openExternalBrowser", "1");
      window.location.href = url.toString();
      return;
    }
    // Android Chrome intent escape (breaks out of FB / IG / TikTok WebView)
    if (android) {
      const bare = `${url.host}${url.pathname}${url.search}${url.hash}`;
      window.location.href = `intent://${bare}#Intent;scheme=https;package=com.android.chrome;end`;
      return;
    }
    // iOS in-app browsers cannot be programmatically escaped -> show clear 2-step guide
    setShowGuide(true);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleInstall = async () => {
    if (inAppName) {
      openExternalBrowser();
      return;
    }
    if (deferred) {
      const ok = await triggerNativeInstall();
      if (ok) dismiss();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {!online && (
        <div
          role="status"
          id="offline-toast"
          className="jg-glass-pill pointer-events-none fixed right-4 top-20 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-[#D4AF37]/45 bg-[#0b120e]/90 px-3.5 py-1.5 text-xs font-semibold text-[#FFF0A8] shadow-[0_12px_30px_rgba(0,0,0,0.65)] backdrop-blur-md"
        >
          <WifiOff size={13} className="shrink-0 text-amber-300" />
          <span className="truncate">ขาดการเชื่อมต่อเน็ต · รอเชื่อมต่ออัตโนมัติ</span>
        </div>
      )}

      {visible && (
        <div
          role="dialog"
          aria-label="ติดตั้งแอป JAGUAR SPK ลงหน้าจอ"
          className="pwa-banner fixed inset-x-3 top-[calc(4.5rem+env(safe-area-inset-top))] bottom-auto z-50 mx-auto max-w-md rounded-2xl border border-amber-400/60 bg-[#061f12] p-3 shadow-[0_18px_40px_rgb(0_0_0/0.82)] sm:p-3.5"
          id="pwa-install-banner"
        >
          <div className="flex items-start gap-3">
            <img
              src="/apple-touch-icon.png"
              alt="แอป JAGUAR SPK"
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="size-10 shrink-0 rounded-xl border border-amber-400/50 object-cover shadow sm:size-12"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                  <Sparkles size={10} /> {inAppName ? `เปิดใน ${inAppName}` : "เวอร์ชันแอป"}
                </span>
                <span className="text-[10px] font-semibold text-emerald-300">
                  {inAppName ? "เปิดนอกแอปเพื่อติดตั้ง" : "เปิดไว · ลื่นกว่า"}
                </span>
              </div>
              <p className="mt-0.5 font-display text-[13px] font-extrabold text-ink sm:text-sm">
                {inAppName ? `เปิดใน ${ios ? "Safari" : "Chrome"} เพื่อติดตั้งลงหน้าจอ` : "ติดตั้ง JAGUAR SPK ลงหน้าจอ"}
              </p>
              <p className={`text-[11px] leading-snug text-muted ${inAppName ? "" : "hidden sm:block"}`}>
                {inAppName
                  ? `เบราว์เซอร์ใน ${inAppName} ไม่รองรับปุ่มติดตั้งโดยตรง กดเปิดนอกแอปแล้วติดตั้งได้ทันที`
                  : "เปิดเต็มจอเหมือนแอปจริง เข้าบัตรสะสมแต้ม & สั่งดึกได้ใน 1 แตะ"}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="ปิดหน้าต่างติดตั้ง"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 text-ink/80 hover:bg-white/20"
              id="pwa-install-close"
            >
              <X size={16} />
            </button>
          </div>

          {!showGuide ? (
            <div className="mt-2.5 flex gap-2 sm:mt-3">
              <button
                type="button"
                onClick={() => void handleInstall()}
                className="btn btn-primary !min-h-11 flex-1 !text-xs"
                id="pwa-install-cta"
              >
                {inAppName ? (
                  <>
                    <ExternalLink size={15} /> {isLine || android ? `เปิดใน ${ios ? "Safari" : "Chrome"} เลย` : "ดูวิธีเปิดใน Safari"}
                  </>
                ) : (
                  <>
                    <Download size={15} /> {ios ? "วิธีเพิ่มลงหน้าจอ iPhone" : "ติดตั้งลงหน้าจอทันที"}
                  </>
                )}
              </button>
              {inAppName ? (
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="btn btn-ghost !min-h-11 !px-3 !text-xs"
                  id="pwa-copy-link"
                >
                  {copied ? <Check size={14} className="text-em-hi" /> : <Copy size={14} />}
                  {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
                </button>
              ) : (
                <button type="button" onClick={dismiss} className="btn btn-ghost !min-h-11 !px-3 !text-xs">
                  ไว้ทีหลัง
                </button>
              )}
            </div>
          ) : (
            <div className="mt-3 space-y-2 rounded-xl border border-emerald-400/30 bg-black/35 p-2.5 text-xs text-emerald-50">
              {inAppName ? (
                <>
                  <ol className="space-y-1">
                    <li>1. แตะปุ่ม <b>⋯</b> หรือ <b>⋮</b> มุมขวาบน/ล่างของแอป {inAppName}</li>
                    <li>2. เลือก <b>&ldquo;เปิดในเบราว์เซอร์&rdquo;</b> ({ios ? "Safari" : "Chrome"})</li>
                    <li>3. เมื่อเปิดใน {ios ? "Safari" : "Chrome"} แล้ว กด <b>ติดตั้งลงหน้าจอ</b> ได้เลย</li>
                  </ol>
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    className="btn btn-gold !min-h-11 w-full !text-xs"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "คัดลอกลิงก์แล้ว เอาไปวางใน Safari/Chrome ได้เลย" : "คัดลอกลิงก์ไปเปิดใน Safari / Chrome"}
                  </button>
                </>
              ) : ios ? (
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
