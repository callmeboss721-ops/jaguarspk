import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import type { OwnerView } from "@/components/ui/jaguar-owner-dashboard";

const STORAGE_PREFIX = "jg-shift-missions-";

function bangkokDateKey() {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(new Date());
}

type Mission = {
  id: string;
  title: string;
  hint: string;
  icon: string;
  xp: number;
  done: boolean;
  auto?: boolean;
  goView?: OwnerView;
  urgent?: boolean;
};

export function JaguarShiftMissions({
  todayStamps,
  todayDelivered,
  activeOrders,
  hasClosedToday,
  onNavigate,
  onAllDone,
}: {
  todayStamps: number;
  todayDelivered: number;
  activeOrders: number;
  hasClosedToday: boolean;
  onNavigate: (v: OwnerView) => void;
  onAllDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const [celebrated, setCelebrated] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + bangkokDateKey()) ?? "{}");
      if (saved && typeof saved === "object") setManual(saved as Record<string, boolean>);
    } catch {
      setManual({});
    }
  }, []);

  const toggleManual = (id: string) => {
    setManual((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_PREFIX + bangkokDateKey(), JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const missions = useMemo<Mission[]>(
    () => [
      {
        id: "ice",
        title: "เช็กน้ำแข็ง & แช่เย็น 1L",
        hint: "เช็กขวดสูตรแดง เงิน ไก่ พร้อมเสิร์ฟเย็นจัด",
        icon: "/brand/gfx/gfx-clean-cooler.webp",
        xp: 20,
        done: Boolean(manual.ice),
      },
      {
        id: "pos",
        title: "บันทึกขายหน้าร้าน POS",
        hint: todayDelivered > 0 ? `วันนี้ปิดบิลแล้ว ${todayDelivered} รายการ` : "กดไปหน้าขายของเมื่อมีลูกค้าหน้าร้าน",
        icon: "/brand/pos/pos-counter-badge.webp",
        xp: 20,
        done: todayDelivered > 0 || Boolean(manual.pos),
        auto: todayDelivered > 0,
        goView: "pos",
      },
      {
        id: "stamp",
        title: "ปั๊มแต้มให้ลูกค้าสมาชิก",
        hint: todayStamps > 0 ? `วันนี้ปั๊มไปแล้ว +${todayStamps} แต้ม` : "อย่าลืมชวนลูกค้าสแกน QR สะสม 10 แถม 1",
        icon: "/brand/staff/staff-nav-stamp.webp",
        xp: 20,
        done: todayStamps > 0 || Boolean(manual.stamp),
        auto: todayStamps > 0,
        goView: "stamp",
      },
      {
        id: "orders",
        title: activeOrders > 0 ? `เคลียร์ออเดอร์ค้าง (${activeOrders})` : "ไม่มีออเดอร์ค้างส่ง",
        hint: activeOrders > 0 ? "รีบกดอัปเดตสถานะในบอร์ดออเดอร์" : "เคลียร์ครบทุกรายการแล้ว เยี่ยมมาก!",
        icon: "/brand/staff/staff-nav-orders.webp",
        xp: 20,
        done: activeOrders === 0,
        auto: true,
        goView: "orders",
        urgent: activeOrders > 0,
      },
      {
        id: "shift",
        title: "นับเงินสด & บันทึกปิดกะ",
        hint: hasClosedToday ? "บันทึกปิดกะเรียบร้อยแล้ว" : "ก่อนกลับอย่าลืมนับเก๊ะ + กดส่งสรุปให้เจ้าของ",
        icon: "/brand/staff/staff-nav-shift.webp",
        xp: 20,
        done: hasClosedToday || Boolean(manual.shift),
        auto: hasClosedToday,
        goView: "shift",
      },
    ],
    [manual, todayDelivered, todayStamps, activeOrders, hasClosedToday],
  );

  const doneCount = missions.filter((m) => m.done).length;
  const pct = Math.round((doneCount / missions.length) * 100);
  const allDone = doneCount === missions.length;

  useEffect(() => {
    if (allDone && !celebrated) {
      setCelebrated(true);
      onAllDone?.();
    }
  }, [allDone, celebrated, onAllDone]);

  return (
    <section
      className={`mt-3 overflow-hidden rounded-2xl border transition ${
        allDone
          ? "border-amber-400/60 bg-gradient-to-r from-emerald-950/60 via-[var(--fy-card)] to-amber-950/30"
          : "border-[var(--fy-border)] bg-[var(--fy-card)]"
      }`}
      id="staff-missions"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--fy-soft)]"
        id="staff-missions-toggle"
        aria-expanded={open}
      >
        <img
          src={allDone ? "/brand/gfx/gfx-clean-check.webp" : "/brand/staff/staff-nav-mission.webp"}
          alt=""
          className="size-9 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.45)]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-extrabold">
              {allDone ? (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <Sparkles size={13} /> ครบภารกิจกะนี้ 100%! ยอดเยี่ยมมาก
                </span>
              ) : (
                `ภารกิจประจำกะ · ทำแล้ว ${doneCount}/${missions.length} ข้อ (${pct}%)`
              )}
            </p>
            <span className="shrink-0 rounded-full bg-[var(--fy-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--fy-600)]">
              {doneCount * 20}/100 XP
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--fy-muted)]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                allDone
                  ? "bg-gradient-to-r from-emerald-400 to-amber-400"
                  : "bg-gradient-to-r from-[var(--fy-700)] to-[var(--fy-400)]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        {open ? <ChevronUp size={16} className="shrink-0 text-[var(--fy-fg-m)]" /> : <ChevronDown size={16} className="shrink-0 text-[var(--fy-fg-m)]" />}
      </button>

      {open && (
        <div className="grid gap-2 border-t border-[var(--fy-border)] p-3 sm:grid-cols-2 lg:grid-cols-5" id="staff-missions-list">
          {missions.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 transition ${
                m.done
                  ? "border-[var(--fy-600)]/50 bg-[var(--fy-soft)]"
                  : m.urgent
                    ? "border-amber-400/70 bg-amber-500/10"
                    : "border-[var(--fy-border)] bg-[var(--fy-muted)]"
              }`}
              id={`mission-${m.id}`}
            >
              <div className="flex items-start gap-2">
                <img src={m.icon} alt="" className="size-8 shrink-0 object-contain" />
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-bold leading-snug ${m.done ? "line-through opacity-75" : ""}`}>
                    {m.title}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-tight text-[var(--fy-fg-m)]">{m.hint}</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => toggleManual(m.id)}
                  disabled={m.auto}
                  id={`mission-check-${m.id}`}
                  className={`inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold transition ${
                    m.done
                      ? "bg-[var(--fy-700)] text-white"
                      : "border border-[var(--fy-border)] bg-[var(--fy-card)] hover:bg-[var(--fy-soft)]"
                  }`}
                >
                  <Check size={12} /> {m.done ? "เสร็จแล้ว" : "ติ๊กเสร็จ"}
                </button>
                {m.goView && !m.done && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onNavigate(m.goView!);
                    }}
                    className="min-h-8 whitespace-nowrap rounded-full px-2 text-[11px] font-bold text-[var(--fy-600)] hover:underline"
                  >
                    ทำเลย →
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
