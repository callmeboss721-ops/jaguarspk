import { useRef, useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, RotateCcw, Save } from "lucide-react";
import { MENU, type MenuCat } from "@/lib/catalog";
import { useShop, type LiveMenuItem } from "@/lib/loyalty";
import { staffResetMenuItem, staffSaveMenuItem } from "@/lib/ops-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

type Toast = { msg: string; error?: boolean } | null;

const MENU_IMAGE_OPTIONS = Array.from(
  new Map(MENU.map((m) => [m.image, { label: m.name, value: m.image }])).values(),
);

const MENU_CAT_ZONES: {
  id: MenuCat;
  title: string;
  icon: string;
}[] = [
  {
    id: "bottle",
    title: "หมวดน้ำสมุนไพร 1 ลิตร",
    icon: "/brand/pos/pos-cat-bottle.webp",
  },
  {
    id: "flower",
    title: "หมวดดอกกัญชาคัดเกรด",
    icon: "/brand/pos/pos-cat-flower.webp",
  },
  {
    id: "smoke",
    title: "หมวดบุหรี่ซอง (20+)",
    icon: "/brand/pos/pos-cat-smoke.webp",
  },
  {
    id: "addon",
    title: "หมวดมิกเซอร์ & อุปกรณ์เสริม",
    icon: "/brand/pos/pos-cat-addon.webp",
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
  const actionLockRef = useRef(false);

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
    unlockSfx();
    playSfx("tap");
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
    unlockSfx();
    playSfx("tap");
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
    if (!canEdit || actionLockRef.current) return;
    unlockSfx();
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      playSfx("error");
      setToast({ msg: "กรุณาระบุราคาสินค้าให้ถูกต้อง (มากกว่า 0 บาท)", error: true });
      return;
    }
    actionLockRef.current = true;
    setBusy(true);
    try {
      await staffSaveMenuItem({
        data: {
          token,
          id,
          name,
          tag,
          price: numericPrice,
          cat,
          image,
          note,
          inStock,
        },
      });
      shop.refreshMenu();
      playSfx("save");
      setEditing(null);
      setCreating(false);
      setToast({ msg: `บันทึก "${name}" แล้ว` });
    } catch (err) {
      onError(err);
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const resetItem = async (itemId: string, itemName: string) => {
    if (!canEdit || actionLockRef.current) return;
    actionLockRef.current = true;
    unlockSfx();
    setBusy(true);
    try {
      await staffResetMenuItem({ data: { token, id: itemId } });
      shop.refreshMenu();
      playSfx("remove");
      setEditing(null);
      setToast({ msg: `คืนค่า/ลบ "${itemName}" แล้ว` });
    } catch (err) {
      onError(err);
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const toggleItemStock = async (item: LiveMenuItem) => {
    if (!canEdit || actionLockRef.current) return;
    actionLockRef.current = true;
    unlockSfx();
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
      playSfx("save");
      setToast({ msg: `${item.name}: ${!item.inStock ? "เปิดพร้อมขายแล้ว" : "ตั้งเป็นของหมดชั่วคราว"}` });
    } catch (err) {
      onError(err);
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="staff-menu-panel">
      {/* Header Bar */}
      <div className="fy-card flex flex-wrap items-center justify-between gap-2.5 p-4">
        <div>
          <p className="font-display text-sm font-extrabold">
            สินค้าทั้งหมด ({shop.menu.length} รายการ)
          </p>
          <p className="text-xs text-[var(--fy-fg-m)]">
            เปิดขาย {shop.menu.filter((m) => m.inStock).length} · หมดชั่วคราว{" "}
            {shop.menu.filter((m) => !m.inStock).length}
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            className="fy-pill-btn !min-h-[44px] !px-4 !text-xs"
            onClick={openNew}
            id="staff-menu-add"
          >
            <Plus size={15} /> เพิ่มสินค้าใหม่
          </button>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300"
            id="staff-menu-readonly-badge"
          >
            <img
              src="/brand/v4/png/128/shield-pin.png"
              alt=""
              aria-hidden="true"
              width={14}
              height={14}
              decoding="async"
              className="size-3.5 shrink-0 object-contain"
            />
            โหมดพนักงาน: ดูราคา/สถานะได้ (แก้ราคาเฉพาะเจ้าของร้าน)
          </span>
        )}
      </div>

      {/* Owner Edit / Create Form */}
      {canEdit && (editing || creating) && (
        <form onSubmit={save} className="fy-card grid grid-cols-1 min-w-0 gap-3 border-emerald-500/45 p-4" id="staff-menu-form">
          <p className="font-display text-base font-bold text-emerald-700 dark:text-emerald-300">
            {creating ? "เพิ่มสินค้าใหม่" : `แก้ไขรายการ: ${editing?.name}`}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ชื่อสินค้า
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                id="menu-edit-name"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ราคา (บาท)
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-base font-bold text-[var(--fy-fg)] sm:text-sm"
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
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              ป้ายกำกับ
              <input
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                required
                id="menu-edit-tag"
              />
            </label>
            <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
              หมวดหมู่
              <select
                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
                value={cat}
                onChange={(e) => setCat(e.target.value as MenuCat)}
                id="menu-edit-cat"
              >
                <option value="bottle">น้ำสมุนไพร 1 ลิตร</option>
                <option value="flower">ดอกกัญชา</option>
                <option value="smoke">บุหรี่ซอง</option>
                <option value="addon">มิกเซอร์ & อุปกรณ์เสริม</option>
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-xs text-[var(--fy-fg-m)]">
            รูปสินค้า
            <select
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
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
              className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] sm:text-sm"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              id="menu-edit-note"
            />
          </label>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => {
                unlockSfx();
                playSfx("tap");
                setInStock(e.target.checked);
              }}
              className="size-4 accent-emerald-600"
              id="menu-edit-stock"
            />
            มีของพร้อมส่ง (เอาติ๊กออกเพื่อขึ้น “หมดชั่วคราว”)
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" className="fy-pill-btn !min-h-[44px] !px-5 !text-sm" disabled={busy} id="menu-edit-save">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} บันทึก
            </button>
            <button
              type="button"
              className="fy-ghost-btn !min-h-[44px] !px-4 !text-sm"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setEditing(null);
                setCreating(false);
              }}
            >
              ยกเลิก
            </button>
            {editing && (
              <button
                type="button"
                className="fy-ghost-btn ml-auto !min-h-[44px] !px-3.5 !text-xs text-rose-600"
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

      {/* Inventory Table Grouped by Category */}
      {MENU_CAT_ZONES.map((zone) => {
        const items = shop.menu.filter((m) => m.cat === zone.id);
        if (items.length === 0) return null;
        const catPill =
          zone.id === "flower"
            ? "bg-purple-500/15 text-purple-300"
            : zone.id === "smoke"
              ? "bg-sky-500/15 text-sky-300"
              : zone.id === "addon"
                ? "bg-amber-500/15 text-amber-300"
                : "bg-emerald-500/15 text-emerald-300";

        return (
          <section key={zone.id} className="fy-card overflow-hidden" aria-label={zone.title}>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--fy-border)] bg-[var(--fy-muted)] px-3.5 py-2.5 sm:px-4">
              <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${catPill}`}>
                <img
                  src={zone.icon}
                  alt=""
                  aria-hidden="true"
                  width={20}
                  height={20}
                  decoding="async"
                  className="size-5 shrink-0 object-contain"
                />
                <span className="truncate">{zone.title}</span>
              </span>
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
                  className="grid grid-cols-[44px_54px_1fr_auto] items-center gap-2 px-3 py-2 transition hover:bg-[var(--fy-muted)]/60 sm:grid-cols-[56px_68px_1fr_90px_96px] sm:px-4"
                >
                  <span className="font-mono text-xs font-semibold text-[var(--fy-fg-m)]">
                    #{String(idx + 1).padStart(3, "0")}
                  </span>

                  <div className="flex items-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.inStock}
                      disabled={!canEdit || busy}
                      onClick={() => void toggleItemStock(item)}
                      aria-label={`สลับสถานะ ${item.name}`}
                      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition ${
                        !canEdit ? "cursor-not-allowed opacity-65" : ""
                      }`}
                    >
                      <span
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                          item.inStock ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                        }`}
                      >
                        <span
                          className={`inline-block size-4.5 transform rounded-full bg-white shadow transition ${
                            item.inStock ? "translate-x-5.5" : "translate-x-0.5"
                          }`}
                        />
                      </span>
                    </button>
                  </div>

                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={item.image}
                      alt=""
                      aria-hidden="true"
                      width={40}
                      height={40}
                      loading="lazy"
                      decoding="async"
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
                        className="fy-ghost-btn !min-h-[44px] !min-w-[44px] !px-3 !text-xs"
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
