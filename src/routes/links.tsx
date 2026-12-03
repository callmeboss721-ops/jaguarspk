import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, QrCode, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { JaguarMascot } from "@/components/jaguar-mascot";

export const Route = createFileRoute("/links")({
  head: () => ({
    meta: [
      { title: "JAGUAR SPK · ทางลัดหลัก" },
      { name: "description", content: "ทางลัดหลัก JAGUAR SPK หน้าเว็บ หลังบ้าน QR สแกน และหน้าขายสินค้า POS" },
    ],
  }),
  component: LinksHubPage,
});

function LinksHubPage() {
  const [copied, setCopied] = useState(false);

  const copyHubUrl = async () => {
    try {
      const url = typeof window !== "undefined" ? `${window.location.origin}/links` : "https://jaguarspk.vercel.app/links";
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="wrap mx-auto max-w-md py-6 pb-24">
      <header className="panel flex items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <JaguarMascot variant="jaguar" pose="pointing" className="h-18 w-16 shrink-0" tapLine="พร้อมลุย! 🧊" />
          <div>
            <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-9 w-auto object-contain" />
            <p className="mt-0.5 text-xs text-muted">ทางลัดหลัก 4 ช่องทาง</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void copyHubUrl()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-200 active:scale-95"
          id="copy-hub-url"
        >
          {copied ? <Check size={13} className="text-em-hi" /> : <Copy size={13} />}
          {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
        </button>
      </header>

      <nav className="mt-4 grid gap-3" aria-label="ทางลัดหลัก JAGUAR SPK">
        <Link to="/" className="btn btn-primary !min-h-16 !justify-between !px-4 !text-left" id="hub-home">
          <span className="flex items-center gap-3">
            <Store size={21} />
            <span>
              <span className="block text-base font-extrabold leading-tight">ทางเข้าหน้าเว็บ</span>
              <span className="block text-xs font-medium opacity-85">หน้าร้าน · เมนู · สั่งซื้อ</span>
            </span>
          </span>
          <ArrowUpRight size={19} />
        </Link>

        <Link to="/staff" search={{ view: "pos" }} className="btn btn-gold !min-h-16 !justify-between !px-4 !text-left" id="hub-pos">
          <span className="flex items-center gap-3">
            <ShoppingBag size={21} />
            <span>
              <span className="block text-base font-extrabold leading-tight">ขายสินค้า (POS)</span>
              <span className="block text-xs font-semibold opacity-80">คิดเงิน · แก้ไขยอดรับจริง · บันทึกขาย</span>
            </span>
          </span>
          <ArrowUpRight size={19} />
        </Link>

        <Link to="/qr" className="panel flex min-h-16 items-center justify-between gap-3 p-4 transition active:scale-[0.98]" id="hub-qr">
          <span className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-em-hi">
              <QrCode size={21} />
            </span>
            <span>
              <span className="block text-base font-bold text-ink">QR สแกนสะสมแต้ม</span>
              <span className="block text-xs text-muted">หน้า QR หน้าร้านให้ลูกค้าสแกน</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-muted" />
        </Link>

        <Link to="/staff" className="panel flex min-h-16 items-center justify-between gap-3 p-4 transition active:scale-[0.98]" id="hub-staff">
          <span className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-gold">
              <ShieldCheck size={21} />
            </span>
            <span>
              <span className="block text-base font-bold text-ink">หลังบ้าน (Owner / Staff)</span>
              <span className="block text-xs text-muted">ปั๊มแต้ม · ออเดอร์ · สต๊อก · บัญชี</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-muted" />
        </Link>
      </nav>
    </div>
  );
}
