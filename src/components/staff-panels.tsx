import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  BarChart3,
  Bike,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Users,
  XCircle,
} from "lucide-react";
import { MENU, type MenuCat } from "@/lib/catalog";
import { useShop, type LiveMenuItem } from "@/lib/loyalty";
import {
  staffDashboard,
  staffListOrders,
  staffResetMenuItem,
  staffSaveMenuItem,
  staffUpdateOrderStatus,
  type OrderStatus,
  type OrderView,
  type StaffDashboardData,
} from "@/lib/ops-api";

type Toast = { msg: string; error?: boolean } | null;

const STATUS_META: Record<OrderStatus, { label: string; color: string }> = {
  received: { label: "รับออเดอร์", color: "text-gold" },
  delivering: { label: "กำลังส่ง", color: "text-em-hi" },
  delivered: { label: "ส่งถึงแล้ว", color: "text-muted" },
  cancelled: { label: "ยกเลิก", color: "text-muted line-through" },
};

const MENU_IMAGE_OPTIONS = MENU.map((m) => ({ label: m.name, value: m.image }));

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

// ── Orders Panel ─────────────────────────────────────────────────────────

export function StaffOrdersPanel({
  token,
  staffName,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrders(await staffListOrders({ data: { token } }));
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [token, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const setStatus = async (orderCode: string, status: OrderStatus) => {
    setBusyCode(orderCode);
    try {
      const updated = await staffUpdateOrderStatus({
        data: { token, orderCode, status, staffLabel: staffName },
      });
      setOrders((prev) => prev.map((o) => (o.orderCode === orderCode ? updated : o)));
      setToast({ msg: `${orderCode} → ${STATUS_META[status].label}` });
    } catch (e) {
      onError(e);
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="mt-5 grid gap-3" id="staff-orders-panel">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">ออเดอร์ทั้งหมด ({orders.length})</p>
        <button type="button" className="btn btn-ghost min-h-11 px-3.5 text-xs" onClick={() => void load()} disabled={loading} id="staff-orders-refresh">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรช
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <div className="flex justify-center py-8 text-muted">
          <Loader2 className="animate-spin" />
        </div>
      ) : orders.length === 0 ? (
        <div className="panel p-6 text-center text-sm text-muted">
          <Package size={28} className="mx-auto mb-2 opacity-60" />
          ยังไม่มีออเดอร์ที่บันทึกในระบบ
        </div>
      ) : (
        orders.map((o) => {
          const meta = STATUS_META[o.status];
          const isBusy = busyCode === o.orderCode;
          return (
            <article key={o.orderCode} className="panel p-4" id={`staff-order-${o.orderCode}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-base font-extrabold text-gold">{o.orderCode}</p>
                  <p className="text-xs text-muted">
                    {fmtTime(o.createdAt)} {o.area ? `· ${o.area}` : ""}
                  </p>
                </div>
                <span className={`text-xs font-bold ${meta.color}`}>{meta.label}</span>
              </div>

              <ul className="mt-2.5 space-y-1 text-sm">
                {o.items.map((it, idx) => (
                  <li key={`${it.id}-${idx}`} className="flex justify-between gap-2">
                    <span>
                      {it.name} <span className="text-muted">×{it.qty}</span>
                    </span>
                    <span className="price text-gold">฿{it.price * it.qty}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                <span className="price text-lg">รวม ฿{o.total}</span>
                <div className="flex flex-wrap gap-1.5">
                  {o.status === "received" && (
                    <button
                      type="button"
                      className="btn btn-primary min-h-11 px-3.5 text-xs"
                      disabled={isBusy}
                      onClick={() => void setStatus(o.orderCode, "delivering")}
                      id={`order-ship-${o.orderCode}`}
                    >
                      {isBusy ? <Loader2 size={14} className="animate-spin" /> : <Bike size={15} />} ออกส่งแล้ว
                    </button>
                  )}
                  {o.status === "delivering" && (
                    <button
                      type="button"
                      className="btn btn-gold min-h-11 px-3.5 text-xs"
                      disabled={isBusy}
                      onClick={() => void setStatus(o.orderCode, "delivered")}
                      id={`order-done-${o.orderCode}`}
                    >
                      {isBusy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={15} />} ส่งถึงแล้ว
                    </button>
                  )}
                  {(o.status === "received" || o.status === "delivering") && (
                    <button
                      type="button"
                      className="btn btn-ghost min-h-11 px-3 text-xs"
                      disabled={isBusy}
                      onClick={() => void setStatus(o.orderCode, "cancelled")}
                      aria-label="ยกเลิกออเดอร์"
                    >
                      <XCircle size={15} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}

// ── Dashboard Panel ──────────────────────────────────────────────────────

export function StaffDashboardPanel({
  token,
  onError,
  onPickMember,
}: {
  token: string;
  onError: (e: unknown) => void;
  onPickMember: (code: string) => void;
}) {
  const [data, setData] = useState<StaffDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await staffDashboard({ data: { token } }));
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [token, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="flex justify-center py-10 text-muted">
        <Loader2 className="animate-spin" />
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="mt-5 grid gap-4" id="staff-dash-panel">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <BarChart3 size={15} /> สรุปวันนี้ (เวลาไทย)
        </p>
        <button type="button" className="btn btn-ghost min-h-11 px-3.5 text-xs" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรช
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="panel p-3.5">
          <p className="text-xs text-muted">แต้มที่ปั๊มวันนี้</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-em-hi" id="dash-stamps-today">
            +{data.todayStamps}
          </p>
        </div>
        <div className="panel p-3.5">
          <p className="text-xs text-muted">แลกฟรีวันนี้</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-gold">{data.todayRedeems}</p>
        </div>
        <div className="panel p-3.5">
          <p className="text-xs text-muted">สมาชิกทั้งหมด</p>
          <p className="mt-1 font-display text-2xl font-extrabold">{data.totalMembers}</p>
        </div>
        <div className="panel p-3.5">
          <p className="text-xs text-muted">ออเดอร์กำลังส่ง</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-em-hi">{data.activeOrders}</p>
        </div>
        <div className="panel p-3.5">
          <p className="text-xs text-muted">ส่งแล้ววันนี้</p>
          <p className="mt-1 font-display text-2xl font-extrabold">{data.todayDelivered}</p>
        </div>
        <div className="panel p-3.5">
          <p className="text-xs text-muted">ยอดออเดอร์วันนี้</p>
          <p className="price mt-1 text-2xl text-gold">฿{data.todayRevenue}</p>
        </div>
      </div>

      <section className="panel p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
          <Users size={14} /> ลูกค้าประจำ (Top Members)
        </p>
        {data.topMembers.length === 0 ? (
          <p className="mt-3 text-sm text-muted">ยังไม่มีสมาชิกในระบบ</p>
        ) : (
          <ul className="mt-3 divide-y divide-line" id="dash-top-members">
            {data.topMembers.map((m, i) => (
              <li key={m.memberCode} className="flex items-center justify-between gap-2 py-2.5">
                <button
                  type="button"
                  className="min-h-11 text-left hover:underline"
                  onClick={() => onPickMember(m.memberCode)}
                >
                  <p className="font-mono text-sm font-bold text-ink">
                    #{i + 1} {m.memberCode}
                  </p>
                  <p className="text-xs text-muted">
                    กระท่อม {m.kratomPoints}/10 · กัญชา {m.cannabisPoints}/10
                  </p>
                </button>
                <span className="rounded-full bg-em/15 px-2.5 py-1 text-xs font-bold text-em-hi">
                  รวม {m.totalStamps} แต้ม
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.recentEvents.length > 0 && (
        <section className="panel p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
            <ClipboardList size={14} /> ประวัติปั๊มแต้มล่าสุด
          </p>
          <ul className="mt-2.5 space-y-1.5 text-sm">
            {data.recentEvents.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  <b className="font-mono text-xs text-gold">{ev.memberCode}</b>{" "}
                  {ev.delta > 0 ? `+${ev.delta}` : ev.delta} ({ev.kind === "kratom" ? "กระท่อม" : "กัญชา"})
                  {ev.staffLabel ? <span className="text-muted"> · {ev.staffLabel}</span> : null}
                </span>
                <span className="shrink-0 text-xs text-muted">{fmtTime(ev.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ── Menu / Price Editor Panel ────────────────────────────────────────────

const MENU_CAT_ZONES: {
  id: MenuCat;
  title: string;
  sub: string;
  sectionCls: string;
  headerCls: string;
  badgeCls: string;
  nameCls: string;
  rowCls: string;
}[] = [
  {
    id: "bottle",
    title: "🌿 หมวดน้ำสมุนไพร 1 ลิตร (Kratom 1L)",
    sub: "สีเขียวมรกต · เครื่องดื่มแช่เย็นพร้อมส่ง",
    sectionCls: "border-emerald-400/35 bg-gradient-to-b from-[#082214] to-[#07140d]",
    headerCls: "text-emerald-300",
    badgeCls: "border-emerald-400/45 bg-emerald-500/20 text-emerald-200",
    nameCls: "text-emerald-100",
    rowCls: "border-emerald-400/20 bg-black/40 hover:border-emerald-400/45",
  },
  {
    id: "flower",
    title: "🌸 หมวดดอกกัญชาคัดเกรด (Cannabis Flower)",
    sub: "สีม่วงไวโอเล็ต · ช่อดอกทริมมือเกรดพรีเมียม",
    sectionCls: "border-fuchsia-400/35 bg-gradient-to-b from-[#1f0f29] to-[#110917]",
    headerCls: "text-fuchsia-300",
    badgeCls: "border-fuchsia-400/45 bg-fuchsia-500/20 text-fuchsia-200",
    nameCls: "text-fuchsia-100",
    rowCls: "border-fuchsia-400/20 bg-black/40 hover:border-fuchsia-400/45",
  },
  {
    id: "smoke",
    title: "🚬 หมวดบุหรี่ซอง (Cigarettes 20+)",
    sub: "สีฟ้าสกายบลู · สินค้าซองหน้าเคาน์เตอร์",
    sectionCls: "border-sky-400/35 bg-gradient-to-b from-[#0b1d2b] to-[#08111a]",
    headerCls: "text-sky-300",
    badgeCls: "border-sky-400/45 bg-sky-500/20 text-sky-200",
    nameCls: "text-sky-100",
    rowCls: "border-sky-400/20 bg-black/40 hover:border-sky-400/45",
  },
];

export function StaffMenuPanel({
  token,
  canEdit = true,
  onError,
  setToast,
}: {
  token: string;
  canEdit?: boolean;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const shop = useShop();
  const [editing, setEditing] = useState<LiveMenuItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [price, setPrice] = useState("50");
  const [cat, setCat] = useState<MenuCat>("bottle");
  const [image, setImage] = useState(MENU_IMAGE_OPTIONS[0].value);
  const [note, setNote] = useState("");
  const [inStock, setInStock] = useState(true);

  const openEdit = (item: LiveMenuItem) => {
    if (!canEdit) return;
    setCreating(false);
    setEditing(item);
    setId(item.id);
    setName(item.name);
    setTag(item.tag);
    setPrice(String(item.price));
    setCat(item.cat);
    setImage(item.image);
    setNote(item.note);
    setInStock(item.inStock);
  };

  const openNew = () => {
    if (!canEdit) return;
    setEditing(null);
    setCreating(true);
    setId(`item-${Date.now().toString(36).slice(-4)}`);
    setName("");
    setTag("เมนูใหม่");
    setPrice("50");
    setCat("bottle");
    setImage(MENU_IMAGE_OPTIONS[0].value);
    setNote("");
    setInStock(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    try {
      await staffSaveMenuItem({
        data: {
          token,
          id,
          name,
          tag,
          price: Number(price),
          cat,
          image,
          note,
          inStock,
        },
      });
      shop.refreshMenu();
      setEditing(null);
      setCreating(false);
      setToast({ msg: `บันทึก "${name}" แล้ว` });
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  const resetItem = async (itemId: string, itemName: string) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await staffResetMenuItem({ data: { token, id: itemId } });
      shop.refreshMenu();
      setEditing(null);
      setToast({ msg: `คืนค่า/ลบ "${itemName}" แล้ว` });
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  const toggleItemStock = async (item: LiveMenuItem) => {
    if (!canEdit || busy) return;
    setBusy(true);
    try {
      await staffSaveMenuItem({
        data: {
          token,
          id: item.id,
          name: item.name,
          tag: item.tag,
          price: item.price,
          cat: item.cat,
          image: item.image,
          note: item.note,
          inStock: !item.inStock,
        },
      });
      shop.refreshMenu();
      setToast({ msg: `${item.name}: ${!item.inStock ? "เปิดพร้อมขายแล้ว" : "ตั้งเป็นของหมดชั่วคราว"}` });
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4" id="staff-menu-panel">
      {/* POSNova Inventory Header Bar */}
      <div className="fy-card flex flex-wrap items-center justify-between gap-2.5 p-4">
        <div>
          <p className="font-display text-sm font-extrabold">
            สินค้าทั้งหมด ({shop.menu.length} รายการ)
          </p>
          <p className="text-xs text-[var(--fy-fg-m)]">
            เปิดขาย {shop.menu.filter((m) => m.inStock).length} · หมดชั่วคราว {shop.menu.filter((m) => !m.inStock).length}
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            className="fy-pill-btn !min-h-10 !px-4 !text-xs"
            onClick={openNew}
            id="staff-menu-add"
          >
            <Plus size={15} /> เพิ่มสินค้าใหม่
          </button>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300"
            id="staff-menu-readonly-badge"
          >
            🔒 โหมดพนักงาน: ดูราคา/สถานะได้ (แก้ราคาเฉพาะเจ้าของร้าน)
          </span>
        )}
      </div>

      {/* Owner Edit / Create Form */}
      {canEdit && (editing || creating) && (
        <form onSubmit={save} className="fy-card grid gap-3 border-emerald-500/45 p-4" id="staff-menu-form">
          <p className="font-display text-base font-bold text-emerald-700 dark:text-emerald-300">
            {creating ? "เพิ่มสินค้าใหม่" : `แก้ไขรายการ: ${editing?.name}`}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ชื่อสินค้า
              <input
                className="min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                id="menu-edit-name"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ราคา (บาท)
              <input
                className="min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-sm font-bold text-[var(--fy-fg)]"
                type="number"
                min={1}
                max={9999}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                id="menu-edit-price"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ป้ายกำกับ
              <input
                className="min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                required
                id="menu-edit-tag"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              หมวดหมู่
              <select
                className="min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
                value={cat}
                onChange={(e) => setCat(e.target.value as MenuCat)}
                id="menu-edit-cat"
              >
                <option value="bottle">🌿 น้ำสมุนไพร 1L</option>
                <option value="flower">🌸 ดอกกัญชา</option>
                <option value="smoke">🚬 บุหรี่</option>
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
            รูปสินค้า
            <select
              className="min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              id="menu-edit-image"
            >
              {MENU_IMAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
            คำอธิบายสั้น
            <input
              className="min-h-10 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-sm text-[var(--fy-fg)]"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              id="menu-edit-note"
            />
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="size-4 accent-emerald-600"
              id="menu-edit-stock"
            />
            มีของพร้อมส่ง (เอาติ๊กออกเพื่อขึ้น “หมดชั่วคราว”)
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" className="fy-pill-btn !min-h-10 !px-5 !text-sm" disabled={busy} id="menu-edit-save">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} บันทึก
            </button>
            <button
              type="button"
              className="fy-ghost-btn !min-h-10 !px-4 !text-sm"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
            >
              ยกเลิก
            </button>
            {editing && (
              <button
                type="button"
                className="fy-ghost-btn ml-auto !min-h-10 !px-3 !text-xs text-rose-600"
                disabled={busy}
                onClick={() => void resetItem(editing.id, editing.name)}
                id="menu-edit-reset"
              >
                <RotateCcw size={14} /> {editing.isCustom ? "ลบรายการ" : "คืนค่าเดิม"}
              </button>
            )}
          </div>
        </form>
      )}

      {/* POSNova Inventory Table Grouped Cleanly by Category (ID · Status Switch · Product · Price · Edit) */}
      {MENU_CAT_ZONES.map((zone) => {
        const items = shop.menu.filter((m) => m.cat === zone.id);
        if (items.length === 0) return null;
        const catPill =
          zone.id === "flower"
            ? "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300"
            : zone.id === "smoke"
              ? "bg-sky-500/12 text-sky-700 dark:text-sky-300"
              : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";

        return (
          <section key={zone.id} className="fy-card overflow-hidden" aria-label={zone.title}>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2.5 sm:px-4">
              <span className={`min-w-0 truncate rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${catPill}`}>{zone.title}</span>
              <span className="shrink-0 font-mono text-xs font-bold text-[var(--fy-fg-m)]">{items.length} รายการ</span>
            </div>

            <div className="grid grid-cols-[44px_54px_1fr_auto] items-center gap-2 border-b border-[var(--fy-border)] px-3 py-2 text-[11px] font-bold text-[var(--fy-fg-m)] sm:grid-cols-[56px_68px_1fr_90px_96px] sm:px-4">
              <span>รหัส</span>
              <span>สถานะ</span>
              <span>สินค้า</span>
              <span className="hidden text-right sm:block">ราคา</span>
              <span className="text-right">จัดการ</span>
            </div>

            <div className="divide-y divide-[var(--fy-border)]">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  id={`staff-menu-row-${item.id}`}
                  className="grid grid-cols-[44px_54px_1fr_auto] items-center gap-2 px-3 py-2.5 transition hover:bg-[var(--fy-muted)]/60 sm:grid-cols-[56px_68px_1fr_90px_96px] sm:px-4"
                >
                  <span className="font-mono text-xs font-semibold text-[var(--fy-fg-m)]">
                    #{String(idx + 1).padStart(3, "0")}
                  </span>

                  <div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.inStock}
                      disabled={!canEdit || busy}
                      onClick={() => void toggleItemStock(item)}
                      aria-label={`สลับสถานะ ${item.name}`}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                        item.inStock ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                      } ${!canEdit ? "cursor-not-allowed opacity-65" : ""}`}
                    >
                      <span
                        className={`inline-block size-4.5 transform rounded-full bg-white shadow transition ${
                          item.inStock ? "translate-x-5.5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={item.image}
                      alt=""
                      className="size-10 shrink-0 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-0.5 object-contain"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold">{item.name}</p>
                      <p className="truncate text-[11px] text-[var(--fy-fg-m)]">
                        <span className="font-mono font-bold text-emerald-600 sm:hidden dark:text-emerald-400">
                          ฿{item.price} ·{" "}
                        </span>
                        {item.tag}
                      </p>
                    </div>
                  </div>

                  <span className="hidden text-right font-mono text-sm font-black text-emerald-700 sm:block dark:text-emerald-300">
                    ฿{item.price}
                  </span>

                  <div className="flex justify-end">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        id={`staff-menu-edit-${item.id}`}
                        className="fy-ghost-btn !min-h-8 !px-2.5 !text-xs"
                      >
                        <Pencil size={12} /> แก้ไข
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-[var(--fy-fg-m)]">ดูอย่างเดียว</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
