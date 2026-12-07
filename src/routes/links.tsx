import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, MessageCircle } from "lucide-react";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { LINE_URL, MAPS_URL } from "@/lib/catalog";

export const Route = createFileRoute("/links")({
  head: () => ({
    meta: [
      { title: "JAGUAR SPK · ลิงก์ลูกค้า" },
      { name: "description", content: "ลิงก์สำหรับลูกค้า JAGUAR SPK สั่งของ ดูเมนู บัตรสะสมแต้ม ติดตามออเดอร์ แชท LINE และแผนที่ร้าน" },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/links" }],
  }),
  component: CustomerLinksPage,
});

function CustomerLinksPage() {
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
          <JaguarMascot variant="jaguar" pose="pointing" className="h-18 w-16 shrink-0" tapLine="พร้อมลุย!" />
          <div>
            <img
              src="/brand/logo-hd-2026/logo-nav.webp"
              alt="JAGUAR SPK"
              width={384}
              height={170}
              decoding="async"
              className="h-9 w-auto object-contain"
            />
            <p className="mt-0.5 text-xs text-muted">ลิงก์สำหรับลูกค้า · เปิด 24 ชม.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void copyHubUrl()}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-200 active:scale-95"
          id="copy-hub-url"
        >
          {copied ? <Check size={13} className="text-em-hi" /> : <Copy size={13} />}
          {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
        </button>
      </header>

      <nav className="mt-4 grid gap-3" aria-label="ลิงก์สำหรับลูกค้า JAGUAR SPK">
        <Link to="/" hash="menu" className="btn btn-primary !min-h-16 !justify-between !px-4 !text-left" id="hub-menu">
          <span className="flex items-center gap-3">
            <img
              src="/brand/ui/ic-menu.webp"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 object-contain drop-shadow-[0_3px_0_rgb(0_0_0/0.45)]"
            />
            <span>
              <span className="block text-base font-extrabold leading-tight">สั่งของ · ดูเมนู</span>
              <span className="block text-xs font-medium opacity-85">ส่งไว 30 นาที · ฟรีส่งครบ 150฿</span>
            </span>
          </span>
          <ArrowUpRight size={19} />
        </Link>

        <Link to="/card" className="btn btn-gold !min-h-16 !justify-between !px-4 !text-left" id="hub-card">
          <span className="flex items-center gap-3">
            <img
              src="/brand/ui/ic-stamp-coin.webp"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 object-contain drop-shadow-[0_3px_0_rgb(0_0_0/0.45)]"
            />
            <span>
              <span className="block text-base font-extrabold leading-tight">บัตรสะสมแต้ม</span>
              <span className="block text-xs font-semibold opacity-80">ครบ 10 แถม 1 · ดูแต้มคงเหลือ</span>
            </span>
          </span>
          <ArrowUpRight size={19} />
        </Link>

        <Link to="/cannabis-card" className="panel flex min-h-16 items-center justify-between gap-3 p-4 transition active:scale-[0.98]" id="hub-cannabis-card">
          <span className="flex items-center gap-3">
            <img
              src="/brand/ui/ic-cannabis-pass.webp"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 object-contain"
            />
            <span>
              <span className="block text-base font-bold text-ink">บัตรกัญชา</span>
              <span className="block text-xs text-muted">แต้มดอก · สิทธิพิเศษสายเขียว</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-muted" />
        </Link>

        <Link to="/track" className="panel flex min-h-16 items-center justify-between gap-3 p-4 transition active:scale-[0.98]" id="hub-track">
          <span className="flex items-center gap-3">
            <img
              src="/brand/ui/ic-bag.webp"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 object-contain"
            />
            <span>
              <span className="block text-base font-bold text-ink">ติดตามออเดอร์</span>
              <span className="block text-xs text-muted">เช็กสถานะจัดส่งด้วยรหัสออเดอร์</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-muted" />
        </Link>

        <a
          href={LINE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="panel flex min-h-16 items-center justify-between gap-3 p-4 transition active:scale-[0.98]"
          id="hub-line"
        >
          <span className="flex items-center gap-3">
            <img
              src="/brand/ui/ic-line-3d.webp"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 object-contain"
            />
            <span>
              <span className="block text-base font-bold text-ink">แชท LINE สั่งของ</span>
              <span className="block text-xs text-muted">สอบถาม · สั่งด่วน · ส่งถึงบ้าน</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-muted" />
        </a>

        <a
          href={MAPS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="panel flex min-h-16 items-center justify-between gap-3 p-4 transition active:scale-[0.98]"
          id="hub-map"
        >
          <span className="flex items-center gap-3">
            <img
              src="/brand/v4/png/128/map-pin-spk.png"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 object-contain"
            />
            <span>
              <span className="block text-base font-bold text-ink">แผนที่ร้าน · นำทาง</span>
              <span className="block text-xs text-muted">ซอยบุญศิริ 6 · สมุทรปราการ</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-muted" />
        </a>
      </nav>

      <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <MessageCircle size={13} /> ต้องการความช่วยเหลือ ทัก LINE
        <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-em-hi">
          @880beqva
        </a>
      </p>
    </div>
  );
}
