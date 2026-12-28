import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, ClipboardList, Loader2, RefreshCw, Search, XCircle } from "lucide-react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import {
  getMyOrders,
  parseOrderCode,
  trackOrder,
  type OrderStatus,
  type OrderView,
} from "@/lib/ops-api";
import { LINE_ID, LINE_URL } from "@/lib/catalog";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { pushDataLayer } from "@/lib/gtm";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { StampCard } from "@/components/stamp-card";
import { Steps, type StepItem } from "@/components/ui/step-indicator";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "ตรวจรหัสรับหน้าร้าน · JAGUAR SPK" },
      {
        name: "description",
        content:
          "ตรวจสถานะคิวรับสินค้าที่หน้าร้าน JAGUAR SPK แบบเรียลไทม์ด้วยรหัส SPK-XXXX ซอยบุญศิริ 6 สมุทรปราการ เปิด 24 ชม.",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk420.netlify.app/track" }],
  }),
  component: TrackPage,
});

export const LAST_ORDER_KEY = "jaguar-spk-last-order";

const STEPS: (StepItem & { id: OrderStatus })[] = [
  {
    id: "received",
    label: "รับรายการจองแล้ว",
    sub: "ร้านรับออเดอร์และกำลังเตรียมขวด/ดอกคัดเกรด",
    icon: ClipboardList,
    imageSrc: BRAND_ASSETS.screens_front.status_received,
  },
  {
    id: "delivering",
    label: "แพ็กน้ำแข็งเย็นจัด · พร้อมรับ",
    sub: "แช่เย็นจัดรอที่เคาน์เตอร์ ซอยบุญศิริ 6 (เงินสด / โอน QR)",
    icon: CheckCircle2,
    imageSrc: BRAND_ASSETS.screens_front.status_packing_ice,
  },
  {
    id: "delivered",
    label: "รับสินค้าเรียบร้อย",
    sub: "ขอบคุณที่แวะอุดหนุนหน้าร้าน JAGUAR SPK",
    icon: CheckCircle2,
    imageSrc: BRAND_ASSETS.screens_front.status_ready_pickup,
  },
];

const STEP_INDEX: Record<OrderStatus, number> = {
  received: 0,
  delivering: 1,
  delivered: 2,
  cancelled: -1,
};

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "short",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function TrackPage() {
  const { user } = useCurrentUserState();
  const [mounted, setMounted] = useState(false);
  const [input, setInput] = useState("");
  const [order, setOrder] = useState<OrderView | null>(null);
  const [myOrders, setMyOrders] = useState<OrderView[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = useCallback(async (raw: string, silent = false) => {
    const code = parseOrderCode(raw);
    if (!code) {
      if (!silent) setError("รหัสออเดอร์ไม่ถูกต้อง (ตัวอย่าง: SPK-4A9K)");
      return;
    }
    if (!silent) {
      setBusy(true);
      setError(null);
    }
    try {
      const found = await trackOrder({ data: { code } });
      setOrder(found);
      setInput(found.orderCode);
      if (!silent) {
        pushDataLayer("track_order_view", { order_status: found.status });
      }
      try {
        localStorage.setItem(LAST_ORDER_KEY, found.orderCode);
      } catch {
        /* ignore private browsing / storage quota errors */
      }
    } catch (e) {
      if (!silent) {
        setOrder(null);
        setError(e instanceof Error ? e.message : "ไม่พบรหัสออเดอร์นี้");
      }
    } finally {
      if (!silent) setBusy(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("code");
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(LAST_ORDER_KEY);
    } catch {
      /* ignore */
    }
    const saved = fromUrl || stored;
    if (saved) {
      setInput(saved);
      void lookup(saved);
    }
  }, [lookup]);

  useEffect(() => {
    if (!mounted || !user) return;
    getMyOrders()
      .then((list) => {
        setMyOrders(list);
        let hasSaved = false;
        try {
          hasSaved = Boolean(localStorage.getItem(LAST_ORDER_KEY));
        } catch {
          hasSaved = false;
        }
        if (!order && list[0] && !hasSaved) {
          setOrder(list[0]);
          setInput(list[0].orderCode);
        }
      })
      .catch(() => {});
  }, [mounted, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh while active (skip when tab is hidden)
  useEffect(() => {
    if (!order || (order.status !== "received" && order.status !== "delivering")) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void lookup(order.orderCode, true);
      }
    }, 12_000);
    return () => window.clearInterval(id);
  }, [order, lookup]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(input);
  };

  const activeIdx = order ? STEP_INDEX[order.status] : -1;

  return (
    <div data-track-stage="true" className="wrap max-w-lg py-6 pb-20">
      <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink" id="track-back">
        <ArrowLeft size={16} /> กลับหน้าร้าน
      </Link>

      <div
        className="relative mt-4 overflow-hidden rounded-3xl border border-[#A6FF00]/30 bg-[#07150C]/90 p-4 sm:p-5"
        style={{
          boxShadow:
            "inset 0 1.5px 0 rgba(255,196,0,0.24), inset 0 -1px 0 rgba(0,0,0,0.45), 0 20px 44px -18px rgba(0,230,118,0.35)",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-[58%] select-none overflow-hidden"
        >
          <img
            src={BRAND_ASSETS.layouts_3d.front}
            alt=""
            width={640}
            height={360}
            decoding="async"
            className="h-full w-full object-cover object-right opacity-50 saturate-125"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, #07150C 0%, rgba(7,21,12,0.86) 40%, rgba(7,21,12,0.25) 82%, transparent 100%)",
            }}
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#00E676] via-[#FFC400] to-[#B266FF]"
        />

        <div className="relative z-10 flex items-center gap-3.5">
          <div className="relative grid size-20 shrink-0 place-items-center rounded-2xl border border-[#FFC400]/35 bg-[#0D1F10]/85 shadow-md">
            <img
              src="/brand/mascot/3062.webp"
              alt="มาสคอตเสือ JAGUAR SPK ยืนต้อนรับหน้าร้าน"
              width={900}
              height={900}
              decoding="async"
              className="pointer-events-none relative z-10 size-16 select-none object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
            />
          </div>
          <div>
            <p className="eyebrow">เช็กคิวรับสินค้าหน้าร้าน · 3D LIVE</p>
            <h1 className="street-title mt-1 text-4xl">
              <span className="hl">ตรวจรหัส</span> <span className="gold">ออเดอร์</span>
            </h1>
          </div>
        </div>
        <p className="relative z-10 mt-2.5 text-sm text-muted">
          ใส่รหัสออเดอร์ (SPK-XXXX) เพื่อตรวจสถานะรายการจองรับที่หน้าร้านซอยบุญศิริ 6
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 flex gap-2" id="track-form">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          placeholder="SPK-XXXX"
          aria-label="รหัสออเดอร์"
          className="field min-w-0 flex-1 font-sans tabular-nums text-base tracking-wider uppercase"
          id="track-input"
        />
        <button type="submit" className="jg-cyber-cta-primary !min-h-12 shrink-0 !px-5 !text-sm" disabled={busy} id="track-submit">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
          <span>ค้นหา</span>
        </button>
      </form>

      {!order && !error && (
        <section className="panel mt-5 p-4 sm:p-5" id="track-steps-preview" aria-label="ขั้นตอนรับสินค้าหน้าร้าน">
          <p className="text-xs font-extrabold tracking-wider text-[#A6FF00] uppercase">
            3 ขั้นตอนสถานะรับหน้าร้าน
          </p>
          <div className="mt-4">
            <Steps orientation="horizontal" activeStep={0} items={STEPS} />
          </div>
        </section>
      )}

      {error && (
        <div className="panel mt-4 flex items-center gap-3 p-3.5 text-sm text-gold" role="alert" id="track-error">
          <JaguarMascot pose="confused" confused className="h-20 w-16 shrink-0" />
          <div>
            <p className="font-display font-bold text-ink">หาออเดอร์ไม่เจอครับ?</p>
            <p className="mt-0.5 text-xs text-gold">{error}</p>
          </div>
        </div>
      )}

      {order && (
        <section className="panel mt-6 p-5" id="track-card" aria-label="สถานะออเดอร์">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-muted">รหัสออเดอร์</p>
              <p
                className="order-code font-mono text-2xl font-extrabold tracking-wider text-gold"
                id="track-code"
                data-selectable="true"
              >
                {order.orderCode}
              </p>
              <p className="mt-0.5 text-xs text-muted">สั่งเมื่อ {fmtTime(order.createdAt)}</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost min-h-11 px-3.5 text-xs"
              onClick={() => void lookup(order.orderCode)}
              disabled={busy}
              id="track-refresh"
            >
              <RefreshCw size={14} className={busy ? "animate-spin" : ""} /> อัปเดต
            </button>
          </div>

          {order.status === "cancelled" ? (
            <div className="mt-5 flex items-center gap-3 rounded-xl bg-bg/70 p-4 text-sm text-gold ring-1 ring-line">
              <XCircle size={22} className="shrink-0" />
              <div>
                <p className="font-bold">ออเดอร์นี้ถูกยกเลิก</p>
                <p className="text-xs text-muted">ติดต่อแอดมินผ่าน LINE {LINE_ID} หากมีข้อสงสัย</p>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <Steps
                id="track-steps"
                orientation="vertical"
                activeStep={order.status === "delivered" ? STEPS.length : activeIdx}
                items={STEPS}
              />
            </div>
          )}

          <div className="mt-6 border-t border-line pt-4">
            <p className="text-xs font-medium text-muted">รายการสินค้า</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {order.items.map((item, idx) => (
                <li key={`${item.id}-${idx}`} className="flex justify-between gap-2">
                  <span>
                    {item.name} <span className="text-muted">×{item.qty}</span>
                  </span>
                  <span className="price text-gold">฿{item.price * item.qty}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
              <span className="font-medium">ยอดรวม</span>
              <span className="price text-2xl text-ink">฿{order.total}</span>
            </div>
            {order.area && <p className="mt-2 text-xs text-muted">โซนส่ง: {order.area}</p>}
            {order.note && <p className="mt-1 text-xs text-muted">หมายเหตุ: {order.note}</p>}
          </div>

          <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost mt-5 w-full text-sm"
          >
            <img
              src="/brand/ui/ic-line-3d.webp"
              alt=""
              width={24}
              height={24}
              loading="lazy"
              decoding="async"
              className="size-6 object-contain"
            />
            ทักแอดมินทาง LINE {LINE_ID}
          </a>
        </section>
      )}

      {mounted && myOrders.length > 0 && (
        <section className="mt-7" aria-label="ออเดอร์ล่าสุดของคุณ">
          <p className="eyebrow">ออเดอร์ล่าสุดในบัญชี</p>
          <div className="mt-3 space-y-2">
            {myOrders.map((o) => (
              <button
                key={o.orderCode}
                type="button"
                className="flex min-h-14 w-full items-center justify-between rounded-xl bg-surface/90 px-4 py-3 text-left ring-1 ring-line hover:ring-gold/50"
                onClick={() => void lookup(o.orderCode)}
              >
                <div>
                  <p className="order-code font-mono text-sm font-bold text-gold" data-selectable="true">
                    {o.orderCode}
                  </p>
                  <p className="text-xs text-muted">{fmtTime(o.createdAt)} · {o.items.length} รายการ</p>
                </div>
                <div className="text-right">
                  <p className="price text-base">฿{o.total}</p>
                  <p className="text-xs text-em-hi">
                    {o.status === "received"
                      ? "รับออเดอร์"
                      : o.status === "delivering"
                        ? "กำลังส่ง"
                        : o.status === "delivered"
                          ? "ถึงแล้ว"
                          : "ยกเลิก"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-7" id="track-vip-stamp-section" aria-label="บัตรสะสมแต้ม VIP 10 แถม 1">
        <StampCard kind="kratom" />
      </section>
    </div>
  );
}
