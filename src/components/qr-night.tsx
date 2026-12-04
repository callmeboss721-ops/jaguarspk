import { useEffect, useState } from "react";
import { qrPayload, STAMP_GOAL, type StampKind } from "@/lib/loyalty-api";

const TITLES: Record<StampKind, string> = {
  kratom: "บัตรกระท่อม",
  cannabis: "บัตรกัญชา",
};

/** Full-screen white QR for scanning in the dark. Live: re-renders as staff stamps. */
export function QrNight({
  kind,
  points,
  memberLabel,
  qrKey,
  open,
  flash,
  onClose,
}: {
  kind: StampKind;
  points: number;
  memberLabel: string;
  qrKey: string;
  open: boolean;
  flash: string | null;
  onClose: () => void;
}) {
  const [src, setSrc] = useState("");
  const code = qrPayload(qrKey);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setSrc("");
    void import("qrcode")
      .then((mod) =>
        mod.default.toDataURL(code, {
          margin: 2,
          width: 720,
          errorCorrectionLevel: "M",
          color: { dark: "#111311", light: "#ffffff" },
        }),
      )
      .then((url) => {
        if (alive) setSrc(url);
      });
    return () => {
      alive = false;
    };
  }, [open, code]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-scan text-scan-ink" role="dialog" aria-modal="true" aria-label="คิวอาร์สแกนกลางคืน">
      <div className="flex min-h-full flex-col items-center justify-center gap-4 px-5 py-8">
        <p className="font-display text-2xl font-extrabold">{TITLES[kind]}</p>
        <p className="text-center text-sm font-semibold">ให้พนักงานสแกนเพื่อปั๊มแต้ม · หรือบอกชื่อเล่น / เบอร์โทร / รหัส 6 หลัก</p>
        {src ? (
          <img src={src} alt={`คิวอาร์สมาชิก ${memberLabel}`} className="w-full max-w-xs bg-scan" />
        ) : (
          <div className="grid size-64 place-items-center text-sm font-semibold">กำลังสร้างคิวอาร์…</div>
        )}
        <p className="text-center font-display text-3xl font-extrabold" id="qr-member">
          {memberLabel}
        </p>
        <p className={`text-center font-display text-xl font-extrabold ${flash ? "qr-flash" : ""}`} id="qr-points">
          {flash ?? `${points} / ${STAMP_GOAL} แต้ม`}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-2 h-12 min-w-40 rounded-full bg-bg px-6 font-display text-base font-extrabold text-ink"
        >
          ปิดหน้าสแกน
        </button>
      </div>
    </div>
  );
}
