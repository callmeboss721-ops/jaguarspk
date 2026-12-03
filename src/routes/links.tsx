import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  Flame,
  Gift,
  LogIn,
  MapPin,
  MessageCircle,
  Package,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
} from "lucide-react";
import { LINE_ID, LINE_URL } from "@/lib/catalog";
import { SHOP_DIRECTIONS_URL, SHOP_LOCATION } from "@/components/store-locator";
import { JaguarMascot } from "@/components/jaguar-mascot";

export const Route = createFileRoute("/links")({
  head: () => ({
    meta: [
      { title: "รวมลิงก์ JAGUAR SPK · สั่งดึก 24 ชม. · บัตรสะสมแต้ม · พิกัดร้าน" },
      { name: "description", content: "รวมทุกลิงก์ JAGUAR SPK เมนูสินค้า บัตรสะสมแต้ม 10 แถม 1 แชท LINE และพิกัดร้านซอยบุญศิริ 6 สมุทรปราการ" },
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
    <div className="wrap mx-auto max-w-md py-6 pb-20">
      {/* ── Brand Header ── */}
      <header className="panel relative overflow-hidden p-5 text-center">
        <div className="flex items-center justify-center gap-3">
          <JaguarMascot variant="jaguar" className="h-24 w-20 shrink-0" autoWink tapLine="พร้อมส่ง 24 ชม.! 🧊" />
          <div className="text-left">
            <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-11 w-auto object-contain" />
            <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <Clock3 size={11} /> เปิด 24 ชม. · สมุทรปราการ
            </p>
            <p className="mt-1 text-xs text-muted">{SHOP_LOCATION.address1} · ส่งฟรีครบ ฿150</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void copyHubUrl()}
          className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-1 text-xs font-bold text-amber-200 transition active:scale-95"
          id="copy-hub-url"
        >
          {copied ? <Check size={13} className="text-em-hi" /> : <Copy size={13} />}
          {copied ? "คัดลอกลิงก์รวมแล้ว!" : "คัดลอกลิงก์หน้านี้ไปแปะ Bio"}
        </button>
      </header>

      {/* ── Primary Customer Links ── */}
      <section className="mt-5 grid gap-2.5" aria-label="ลิงก์หลักสำหรับลูกค้า">
        <p className="px-1 text-[11px] font-extrabold uppercase tracking-widest text-em-hi">สำหรับลูกค้า · Order &amp; VIP</p>

        <Link to="/" hash="menu" className="btn btn-primary !justify-between !px-4 !text-left" id="hub-menu">
          <span className="flex items-center gap-2.5">
            <ShoppingBag size={19} />
            <span>
              <span className="block text-sm font-extrabold leading-tight">ดูเมนู &amp; สั่งซื้อคืนนี้</span>
              <span className="block text-[11px] font-medium opacity-85">น้ำกระท่อม 1L · ดอกกัญชา · บุหรี่</span>
            </span>
          </span>
          <ArrowUpRight size={18} />
        </Link>

        <Link to="/card" className="btn btn-gold !justify-between !px-4 !text-left" id="hub-card">
          <span className="flex items-center gap-2.5">
            <Ticket size={19} />
            <span>
              <span className="block text-sm font-extrabold leading-tight">บัตรสะสมแต้มกระท่อม 1L</span>
              <span className="block text-[11px] font-semibold opacity-80">ทุก ฿100 = 1 แต้ม · ครบ 10 แถมฟรี 1</span>
            </span>
          </span>
          <ArrowUpRight size={18} />
        </Link>

        <Link to="/cannabis-card" className="panel flex items-center justify-between gap-3 p-3.5 transition active:scale-[0.98]" id="hub-cannabis-card">
          <span className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-em-hi">
              <Sparkles size={18} />
            </span>
            <span>
              <span className="block text-sm font-bold text-ink">บัตรสะสมแต้มสายดอก</span>
              <span className="block text-xs text-muted">สะสมครบ 10 ช่อง แลกฟรี 1 กรัม</span>
            </span>
          </span>
          <ArrowUpRight size={16} className="text-muted" />
        </Link>

        <a
          href={LINE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="panel flex items-center justify-between gap-3 p-3.5 transition active:scale-[0.98]"
          id="hub-line"
        >
          <span className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#06c755]/20 text-[#4ade80]">
              <MessageCircle size={18} />
            </span>
            <span>
              <span className="block text-sm font-bold text-ink">แชทสั่งทาง LINE ({LINE_ID})</span>
              <span className="block text-xs text-muted">แอดมินตอบไว ส่งดึกตลอดคืน</span>
            </span>
          </span>
          <ArrowUpRight size={16} className="text-muted" />
        </a>

        <a
          href={SHOP_DIRECTIONS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="panel flex items-center justify-between gap-3 p-3.5 transition active:scale-[0.98]"
          id="hub-maps"
        >
          <span className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-gold">
              <MapPin size={18} />
            </span>
            <span>
              <span className="block text-sm font-bold text-ink">นำทาง Google Maps หน้าร้าน</span>
              <span className="block text-xs text-muted">{SHOP_LOCATION.address1} · อ.เมืองสมุทรปราการ</span>
            </span>
          </span>
          <ArrowUpRight size={16} className="text-muted" />
        </a>

        <div className="grid grid-cols-2 gap-2.5">
          <Link to="/promo" className="panel flex items-center gap-2.5 p-3 transition active:scale-[0.98]" id="hub-promo">
            <Gift size={17} className="shrink-0 text-gold" />
            <span className="text-xs font-bold text-ink">โปรโมชั่นคืนนี้</span>
          </Link>
          <Link to="/track" className="panel flex items-center gap-2.5 p-3 transition active:scale-[0.98]" id="hub-track">
            <Package size={17} className="shrink-0 text-em-hi" />
            <span className="text-xs font-bold text-ink">ติดตามออเดอร์</span>
          </Link>
        </div>
      </section>

      {/* ── Shop / Owner Quick Access ── */}
      <section className="mt-6 grid gap-2" aria-label="ลิงก์สำหรับร้านและเจ้าของ">
        <p className="px-1 text-[11px] font-extrabold uppercase tracking-widest text-gold">หลังร้าน · Owner &amp; Staff</p>
        <div className="grid grid-cols-3 gap-2">
          <Link to="/staff" className="panel flex flex-col items-center gap-1.5 p-3 text-center transition active:scale-95" id="hub-staff">
            <ShieldCheck size={18} className="text-gold" />
            <span className="text-[11px] font-bold text-ink">ระบบร้าน</span>
          </Link>
          <Link to="/qr" className="panel flex flex-col items-center gap-1.5 p-3 text-center transition active:scale-95" id="hub-qr">
            <QrCode size={18} className="text-em-hi" />
            <span className="text-[11px] font-bold text-ink">QR หน้าร้าน</span>
          </Link>
          <Link to="/login" className="panel flex flex-col items-center gap-1.5 p-3 text-center transition active:scale-95" id="hub-login">
            <LogIn size={18} className="text-ink/80" />
            <span className="text-[11px] font-bold text-ink">เข้าสู่ระบบ</span>
          </Link>
        </div>
      </section>

      <p className="mt-6 text-center text-[11px] text-muted">
        <Flame size={11} className="mr-1 inline text-gold" />
        JAGUAR SPK · สมุทรปราการ · 20+ ONLY
      </p>
    </div>
  );
}
