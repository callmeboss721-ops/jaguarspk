import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  COMBO,
  FREE_SHIP,
  LINE_ID,
  LINE_URL,
  MAPS_URL,
  MENU,
  findProduct,
  lineMessage,
  lineOrderUrl,
  type MenuCat,
} from "@/lib/catalog";
import { QUICK, shipCopy, useShop } from "@/lib/loyalty";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const shop = useShop();
  const [cat, setCat] = useState<"all" | MenuCat>("all");
  const visible = MENU.filter((item) => cat === "all" || item.cat === cat);
  const lines = shop.cart.flatMap((line) => {
    const product = findProduct(line.id);
    return product ? [{ ...product, qty: line.qty }] : [];
  });
  const orderUrl = lineOrderUrl(lineMessage(lines, shop.total));
  const fill = Math.min(100, Math.round((shop.total / FREE_SHIP) * 100));

  return (
    <div className="pb-6">
      <section className="grid items-center gap-6 py-8 lg:grid-cols-2 lg:py-12">
        <div>
          <p className="kicker">JAGUAR ATELIER · ซอยบุญศิริ 6</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-none lg:text-6xl">
            สตรีทพรีเมียม
            <br />
            <span className="text-em-hi">เขียวมรกต</span> 24 ชม.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
            น้ำกระท่อม 1 ลิตรและดอกสมุนไพร ส่งฟรีบางเมือง–ปากน้ำเมื่อครบ 150฿ สะสมครบ 10 แถมฟรี 1
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link to="/" hash="menu" className="plate plate-em h-14 w-full sm:w-56">
              เลือกเมนูเลย
            </Link>
            <button type="button" className="plate plate-cream h-14 w-full sm:w-56" onClick={() => shop.add(COMBO.id)}>
              ชุดคอมโบ 150฿ ส่งฟรี
            </button>
          </div>
        </div>
        <div className="pedestal">
          <img
            src="/brand/logo-hd-2026/jaguar_spk_logo_street_badge.png"
            alt="ตราสัญลักษณ์ JAGUAR SPK"
            className="float-y w-44 max-w-[58%] object-contain sm:w-56"
          />
        </div>
      </section>

      <div className="grid grid-cols-4 gap-2.5 lg:grid-cols-8">
        {QUICK.map((item) => (
          <QuickTile key={item.label} item={item} onAdd={shop.add} />
        ))}
      </div>

      <section id="ship" className="mt-7 rounded-card border border-em/40 bg-surface/80 p-4 backdrop-blur-md">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-extrabold">หลอดส่งฟรี 150฿</h2>
            <div className="mt-1 flex items-baseline justify-between gap-3 text-sm font-bold">
              <span>{shipCopy(shop.total)}</span>
              <span className="font-display text-lg text-gold">{shop.total}฿</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-bg" aria-hidden>
              <div className="tube-fill h-full" style={{ width: `${fill}%` }} />
            </div>
          </div>
          <a href={orderUrl} target="_blank" rel="noopener noreferrer" className="plate plate-line h-12 w-full sm:w-52">
            สั่งเข้า LINE {LINE_ID}
          </a>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div>
            <p className="font-display text-lg font-extrabold">ชุดคอมโบ 150฿</p>
            <p className="text-sm text-muted">กดครั้งเดียว หลอดส่งฟรีเต็มทันที</p>
          </div>
          <button type="button" className="plate plate-cream h-12 w-40 text-sm" onClick={() => shop.add(COMBO.id)}>
            ใส่คอมโบ
          </button>
        </div>
        {lines.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {lines.map((line) => (
              <li key={line.id} className="flex items-center justify-between gap-3 text-sm">
                <span>
                  {line.name} × {line.qty}
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-display font-extrabold text-gold">{line.price * line.qty}฿</span>
                  <button type="button" className="font-bold text-muted" onClick={() => shop.remove(line.id)}>
                    ลด
                  </button>
                </span>
              </li>
            ))}
            <li>
              <button type="button" className="text-xs font-bold text-muted" onClick={shop.clear}>
                ล้างตะกร้า
              </button>
            </li>
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">ตะกร้าว่าง · เลือกจาก 8 เมนูหรือใส่ชุดคอมโบ</p>
        )}
      </section>

      <section id="menu" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-3xl font-extrabold">เมนู 8 รายการ</h2>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="กรองเมนู">
            {(
              [
                ["all", "ทั้งหมด"],
                ["bottle", "น้ำใบ 1L"],
                ["flower", "ดอกสมุนไพร"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={cat === id}
                className={`h-10 rounded-full border px-4 text-sm font-bold ${
                  cat === id ? "border-em bg-em text-ink" : "border-line bg-surface text-muted"
                }`}
                onClick={() => setCat(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">เมนูดอกสมุนไพรสำหรับผู้ที่มีอายุ 20 ปีขึ้นไป</p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {visible.map((item) => (
            <article key={item.id} className="rounded-card border border-line bg-surface/85 p-2.5 backdrop-blur-md">
              <img
                src={item.image}
                alt={item.name}
                className="aspect-square w-full rounded-2xl object-cover"
              />
              <p className="mt-2 text-xs font-extrabold text-em-hi">{item.tag}</p>
              <h3 className="font-display text-lg font-extrabold leading-tight">{item.name}</h3>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="font-display text-xl font-extrabold text-gold">{item.price}฿</p>
                <button
                  type="button"
                  className="h-11 rounded-xl border border-em bg-em/15 px-3 text-sm font-extrabold text-ink"
                  onClick={() => shop.add(item.id)}
                >
                  + เพิ่ม
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-3 sm:grid-cols-2">
        <Link to="/card" className="rounded-card border border-line bg-surface/80 p-4">
          <img src="/brand/v4/png/512/kratom-leaf.png" alt="" className="size-16 object-contain" />
          <h2 className="mt-2 font-display text-2xl font-extrabold">บัตรกระท่อม</h2>
          <p className="text-sm text-muted">เหรียญอุ้งเท้า · คูปองฟรี 1 · QR พื้นขาว</p>
        </Link>
        <Link to="/cannabis-card" className="rounded-card border border-line bg-surface/80 p-4">
          <img src="/brand/v4/png/512/cannabis-pass.png" alt="" className="size-16 object-contain" />
          <h2 className="mt-2 font-display text-2xl font-extrabold">บัตรกัญชา</h2>
          <p className="text-sm text-muted">สะสมดอกสมุนไพร · สแกนกลางคืนได้เลย</p>
        </Link>
      </section>

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-sm text-muted">
        <p>97/56 ซอยบุญศิริ 6 สมุทรปราการ · เปิด 24 ชม.</p>
        <p className="flex gap-4 font-bold">
          <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="text-gold">
            แผนที่
          </a>
          <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="text-em-hi">
            LINE {LINE_ID}
          </a>
        </p>
      </footer>
    </div>
  );
}

function QuickTile({
  item,
  onAdd,
}: {
  item: (typeof QUICK)[number];
  onAdd: (id: string) => void;
}) {
  const inner = (
    <>
      <img src={item.icon} alt="" className="mx-auto size-12 object-contain" />
      <span className="mt-1 block text-xs font-bold leading-tight text-ink">{item.label}</span>
    </>
  );
  if (item.href === "line") {
    return (
      <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="ico-tile">
        {inner}
      </a>
    );
  }
  if (item.href === "maps") {
    return (
      <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="ico-tile">
        {inner}
      </a>
    );
  }
  if ("add" in item) {
    return (
      <button type="button" className="ico-tile" onClick={() => onAdd(item.add)}>
        {inner}
      </button>
    );
  }
  if (item.href === "/card") {
    return (
      <Link to="/card" className="ico-tile">
        {inner}
      </Link>
    );
  }
  if (item.href === "/cannabis-card") {
    return (
      <Link to="/cannabis-card" className="ico-tile">
        {inner}
      </Link>
    );
  }
  const hash = item.href.startsWith("/#") ? item.href.slice(2) : "menu";
  return (
    <Link to="/" hash={hash} className="ico-tile">
      {inner}
    </Link>
  );
}
