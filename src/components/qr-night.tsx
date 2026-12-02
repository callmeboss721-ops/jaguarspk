import { useEffect, useState } from "react";
import type { CardKind } from "@/lib/loyalty";

const TITLES: Record<CardKind, string> = {
  kratom: "บัตรกระท่อม",
  cannabis: "บัตรกัญชา",
};

export function QrNight({
  kind,
  points,
  member,
  open,
  onClose,
}: {
  kind: CardKind;
  points: number;
  member: string;
  open: boolean;
  onClose: () => void;
}) {
  const [src, setSrc] = useState("");
  const code = `JAGUARSPK|${kind === "kratom" ? "KRATOM" : "CANNABIS"}|${member || "GUEST"}|${points}/10`;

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
      .then((mod) => {
        const qr = mod.default;
        return qr.toDataURL(code, {
          margin: 2,
          width: 720,
          errorCorrectionLevel: "H",
          color: { dark: "#111311", light: "#ffffff" },
        });
      })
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
      <div className="flex min-h-full flex-col items-center justify-center gap-5 px-5 py-8">
      <p className="font-display text-2xl font-extrabold">{TITLES[kind]}</p>
      <p className="text-center text-sm font-semibold">พื้นขาวเต็มจอ · ให้พนักงานสแกนตอนกลางคืน</p>
      {src ? (
        <img src={src} alt={`คิวอาร์${TITLES[kind]} ${points} จาก 10`} className="w-full max-w-xs bg-scan" />
      ) : (
        <div className="grid size-64 place-items-center text-sm font-semibold">กำลังสร้างคิวอาร์…</div>
      )}
      <p className="text-center font-display text-xl font-extrabold">
        {points} / 10
      </p>
      <p className="max-w-xs break-all text-center font-mono text-xs">{code}</p>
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
